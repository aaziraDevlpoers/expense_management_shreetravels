import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { ensureTestEnvLoaded, resetTestDatabase, seedTestUsers } from "../helpers/test-db";

ensureTestEnvLoaded();

import { app } from "@/app";
import { prisma } from "@/config/prisma";

describe("RBAC, Driver/Vehicle/Staff CRUD & Delete Protection (Integration)", () => {
  beforeEach(async () => {
    await resetTestDatabase(prisma);
    await seedTestUsers(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("shouldForbidBpoFromAdminOnlyRoutesWith403", async () => {
    const bpoAgent = request.agent(app);
    await bpoAgent
      .post("/api/auth/login")
      .send({ username: "bpo1", password: "Bpo@12345" });

    const createDriverRes = await bpoAgent.post("/api/drivers").send({
      name: "TEST DRIVER",
      contactNumber: "9876543210",
      joiningDate: "2026-01-01",
      openingBalance: "0",
    });
    expect(createDriverRes.status).toBe(403);

    const createVehicleRes = await bpoAgent.post("/api/vehicles").send({
      registrationNumber: "MH12AB1234",
      vehicleType: "Sedan",
    });
    expect(createVehicleRes.status).toBe(403);

    const createUserRes = await bpoAgent.post("/api/users").send({
      username: "bpo2",
      name: "BPO 2",
      password: "Password@123",
      role: "BPO",
    });
    expect(createUserRes.status).toBe(403);

    const auditRes = await bpoAgent.get("/api/audit");
    expect(auditRes.status).toBe(403);
  });

  it("shouldAllowAdminToCreateUpdateAndDeleteDriverWithoutTrips", async () => {
    const adminAgent = request.agent(app);
    await adminAgent
      .post("/api/auth/login")
      .send({ username: "admin", password: "Admin@12345" });

    const createRes = await adminAgent.post("/api/drivers").send({
      name: "TEMP DRIVER",
      contactNumber: "9876543210",
      joiningDate: "2026-01-01",
      openingBalance: "500",
    });
    expect(createRes.status).toBe(201);
    const driverId = createRes.body.driver.id;

    const patchRes = await adminAgent
      .patch(`/api/drivers/${driverId}`)
      .send({ status: "INACTIVE" });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.driver.status).toBe("INACTIVE");

    const deleteRes = await adminAgent.delete(`/api/drivers/${driverId}`);
    expect(deleteRes.status).toBe(200);
  });

  it("shouldRejectDeletingDriverWithTripsAndRequireDeactivation", async () => {
    const adminAgent = request.agent(app);
    await adminAgent
      .post("/api/auth/login")
      .send({ username: "admin", password: "Admin@12345" });

    const drv = await adminAgent.post("/api/drivers").send({
      name: "BHARAT MAHAJAN",
      contactNumber: "9822001001",
      joiningDate: "2026-01-01",
      openingBalance: "1355",
    });
    const veh = await adminAgent.post("/api/vehicles").send({
      registrationNumber: "4685",
      vehicleType: "SUV",
    });

    const entryRes = await adminAgent.post("/api/entries").send({
      date: "2026-12-02",
      driverId: drv.body.driver.id,
      vehicleId: veh.body.vehicle.id,
      tripDetails: "CO TO SASWAD",
      offAdv: "800",
      fuel: "454",
    });
    expect(entryRes.status).toBe(201);

    const delDrv = await adminAgent.delete(`/api/drivers/${drv.body.driver.id}`);
    expect(delDrv.status).toBe(409);

    const delVeh = await adminAgent.delete(`/api/vehicles/${veh.body.vehicle.id}`);
    expect(delVeh.status).toBe(409);
  });

  it("shouldRejectDuplicateVehicleRegistrationWith409", async () => {
    const adminAgent = request.agent(app);
    await adminAgent
      .post("/api/auth/login")
      .send({ username: "admin", password: "Admin@12345" });

    await adminAgent.post("/api/vehicles").send({
      registrationNumber: "9197",
      vehicleType: "Sedan",
    });

    const dup = await adminAgent.post("/api/vehicles").send({
      registrationNumber: "9197",
      vehicleType: "SUV",
    });
    expect(dup.status).toBe(409);
  });

  it("shouldReturn404WhenFetchingUnknownDriverOrEntry", async () => {
    const adminAgent = request.agent(app);
    await adminAgent
      .post("/api/auth/login")
      .send({ username: "admin", password: "Admin@12345" });

    expect((await adminAgent.get("/api/drivers/non-existent-id")).status).toBe(404);
    expect((await adminAgent.get("/api/entries/non-existent-id")).status).toBe(404);
  });
});
