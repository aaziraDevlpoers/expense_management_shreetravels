import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { ensureTestEnvLoaded, resetTestDatabase, seedTestUsers } from "../helpers/test-db";

ensureTestEnvLoaded();

import { app } from "@/app";
import { prisma } from "@/config/prisma";

describe("Financial Ledger, Recalculation, Reversal & Audit (Integration)", () => {
  beforeEach(async () => {
    await resetTestDatabase(prisma);
    await seedTestUsers(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function setupDriverAndVehicle() {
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

    await adminAgent.post("/api/auth/logout");

    const bpoAgent = request.agent(app);
    await bpoAgent
      .post("/api/auth/login")
      .send({ username: "bpo1", password: "Bpo@12345" });

    return {
      bpoAgent,
      adminAgent,
      driverId: drv.body.driver.id as string,
      vehicleId: veh.body.vehicle.id as string,
    };
  }

  it("shouldCreateEntriesRecalculateChronologicalRunningBalancesAndMatchSummary", async () => {
    const { bpoAgent, driverId, vehicleId } = await setupDriverAndVehicle();

    const e1 = await bpoAgent.post("/api/entries").send({
      date: "2026-12-02",
      driverId,
      vehicleId,
      tripDetails: "CO TO SASWAD RETURN - CR",
      offAdv: "800",
      custAdv: "0",
      startKm: "45120",
      fuel: "454",
      tollParking: "0",
      other: "110",
      da: "400",
      cashJama: "0",
    });
    expect(e1.status).toBe(201);
    expect(Number(e1.body.entry.tripBalance)).toBe(-164);
    expect(Number(e1.body.entry.runningBalance)).toBe(1191);

    const e2 = await bpoAgent.post("/api/entries").send({
      date: "2026-12-04",
      driverId,
      vehicleId,
      tripDetails: "DROP - CR + PICKUP - CASH",
      offAdv: "1419",
      custAdv: "3750",
      startKm: "45300",
      fuel: "1419",
      tollParking: "0",
      other: "0",
      da: "600",
      cashJama: "3750",
    });
    expect(e2.status).toBe(201);
    expect(Number(e2.body.entry.tripBalance)).toBe(-600);
    expect(Number(e2.body.entry.runningBalance)).toBe(591);

    // Edit earlier entry and confirm subsequent running balance updates
    const editRes = await bpoAgent.patch(`/api/entries/${e1.body.entry.id}`).send({
      fuel: "554",
      reason: "Fuel bill corrected by +100",
    });
    expect(editRes.status).toBe(200);
    expect(Number(editRes.body.entry.tripBalance)).toBe(-264);
    expect(Number(editRes.body.entry.runningBalance)).toBe(1091);

    const ledgerRes = await bpoAgent.get(`/api/drivers/${driverId}`);
    expect(ledgerRes.status).toBe(200);
    expect(ledgerRes.body.summary.netClosingBalance).toBe("491.00");

    const summaryRes = await bpoAgent.get("/api/summary");
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.rows[0].netBalance).toBe("491.00");
  });

  it("shouldRejectEditingEntryWithoutAuditReason", async () => {
    const { bpoAgent, driverId, vehicleId } = await setupDriverAndVehicle();
    const e1 = await bpoAgent.post("/api/entries").send({
      date: "2026-12-02",
      driverId,
      vehicleId,
      tripDetails: "LOCAL TRIP",
      offAdv: "500",
      fuel: "200",
    });

    const badEdit = await bpoAgent.patch(`/api/entries/${e1.body.entry.id}`).send({
      fuel: "300",
      reason: "",
    });
    expect(badEdit.status).toBe(400);
  });

  it("shouldCreateOffsettingReversalEntryAndPreserveOriginal", async () => {
    const { bpoAgent, driverId, vehicleId } = await setupDriverAndVehicle();
    const e1 = await bpoAgent.post("/api/entries").send({
      date: "2026-12-02",
      driverId,
      vehicleId,
      tripDetails: "TRIP TO REVERSE",
      offAdv: "1000",
      fuel: "400",
    });
    expect(Number(e1.body.entry.runningBalance)).toBe(1955);

    const rev = await bpoAgent
      .post(`/api/entries/${e1.body.entry.id}/reverse`)
      .send({ reason: "Duplicate entry entered by mistake" });
    expect(rev.status).toBe(201);

    const ledgerRes = await bpoAgent.get(`/api/drivers/${driverId}`);
    expect(ledgerRes.body.ledger.entries).toHaveLength(2);
    expect(ledgerRes.body.summary.netClosingBalance).toBe("1355.00");
  });

  it("shouldPreventAccidentalDuplicateTripSubmissionWithin15Seconds", async () => {
    const { bpoAgent, driverId, vehicleId } = await setupDriverAndVehicle();
    const payload = {
      date: "2026-12-06",
      driverId,
      vehicleId,
      tripDetails: "O/T 2 DAYS",
      offAdv: "1900",
      custAdv: "1000",
      fuel: "2100",
      da: "1100",
    };

    const first = await bpoAgent.post("/api/entries").send(payload);
    expect(first.status).toBe(201);

    const dup = await bpoAgent.post("/api/entries").send(payload);
    expect(dup.status).toBe(409);
  });
});
