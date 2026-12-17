import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { ensureTestEnvLoaded, resetTestDatabase, seedTestUsers } from "../helpers/test-db";

ensureTestEnvLoaded();

import { app } from "@/app";
import { prisma } from "@/config/prisma";

describe("Auth, Single Session & Password Flows (Integration)", () => {
  beforeEach(async () => {
    await resetTestDatabase(prisma);
    await seedTestUsers(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("shouldLoginAdminAndFetchCurrentUser", async () => {
    const agent = request.agent(app);

    const loginRes = await agent
      .post("/api/auth/login")
      .send({ username: "admin", password: "Admin@12345" });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.username).toBe("admin");
    expect(loginRes.body.user.role).toBe("ADMIN");

    const meRes = await agent.get("/api/auth/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.username).toBe("admin");
  });

  it("shouldRejectUnauthenticatedRequestsWith401", async () => {
    const res = await request(app).get("/api/drivers");
    expect(res.status).toBe(401);
  });

  it("shouldRejectInvalidCredentialsAndRateLimitAfter5Failures", async () => {
    for (let i = 0; i < 5; i++) {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ username: "bpo1", password: "WrongPassword" });
      expect(res.status).toBe(401);
    }

    const lockedRes = await request(app)
      .post("/api/auth/login")
      .send({ username: "bpo1", password: "Bpo@12345" });
    expect(lockedRes.status).toBe(429);
  });

  it("shouldAutomaticallyLogOutExistingDeviceWhenLoggingInFromNewDevice", async () => {
    const agent1 = request.agent(app);
    const agent2 = request.agent(app);

    const first = await agent1
      .post("/api/auth/login")
      .send({ username: "bpo1", password: "Bpo@12345" });
    expect(first.status).toBe(200);
    expect((await agent1.get("/api/auth/me")).status).toBe(200);

    // Logging in from a second device succeeds and revokes the first device's session
    const second = await agent2
      .post("/api/auth/login")
      .send({ username: "bpo1", password: "Bpo@12345" });
    expect(second.status).toBe(200);

    expect((await agent1.get("/api/auth/me")).status).toBe(401);
    expect((await agent2.get("/api/auth/me")).status).toBe(200);
  });

  it("shouldAllowAdminToRevokeBpoActiveSession", async () => {
    const bpoAgent = request.agent(app);
    const adminAgent = request.agent(app);

    const bpoLogin = await bpoAgent
      .post("/api/auth/login")
      .send({ username: "bpo1", password: "Bpo@12345" });
    expect(bpoLogin.status).toBe(200);
    const bpoId = bpoLogin.body.user.id;

    await adminAgent
      .post("/api/auth/login")
      .send({ username: "admin", password: "Admin@12345" });

    const revokeRes = await adminAgent.post(`/api/users/${bpoId}/revoke-session`);
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.revokedCount).toBe(1);

    const bpoMe = await bpoAgent.get("/api/auth/me");
    expect(bpoMe.status).toBe(401);
  });

  it("shouldRestrictPasswordChangesToAdminWithAdminCredentialVerification", async () => {
    const bpoAgent = request.agent(app);
    const bpoLogin = await bpoAgent
      .post("/api/auth/login")
      .send({ username: "bpo1", password: "Bpo@12345" });
    const bpoId = bpoLogin.body.user.id;

    // BPO cannot change their own password
    const bpoChangeRes = await bpoAgent
      .post("/api/auth/change-password")
      .send({ currentPassword: "Bpo@12345", newPassword: "NewBpo@12345" });
    expect(bpoChangeRes.status).toBe(403);

    // BPO cannot use forgot-password
    const bpoForgotRes = await request(app)
      .post("/api/auth/forgot-password")
      .send({ identifier: "bpo1" });
    expect(bpoForgotRes.status).toBe(403);

    // Admin must verify their own Admin password to change an employee's password
    const adminAgent = request.agent(app);
    await adminAgent
      .post("/api/auth/login")
      .send({ username: "admin", password: "Admin@12345" });

    const missingAdminPw = await adminAgent
      .patch(`/api/users/${bpoId}`)
      .send({ password: "NewBpo@12345" });
    expect(missingAdminPw.status).toBe(400);

    const wrongAdminPw = await adminAgent
      .patch(`/api/users/${bpoId}`)
      .send({ password: "NewBpo@12345", adminPassword: "WrongPassword" });
    expect(wrongAdminPw.status).toBe(401);

    const validChange = await adminAgent
      .patch(`/api/users/${bpoId}`)
      .send({ password: "NewBpo@12345", adminPassword: "Admin@12345" });
    expect(validChange.status).toBe(200);

    // Employee can now log in with the new password
    const loginNew = await request(app)
      .post("/api/auth/login")
      .send({ username: "bpo1", password: "NewBpo@12345" });
    expect(loginNew.status).toBe(200);
  });

  it("shouldAllowAdminPasswordResetUsingToken", async () => {
    const forgotRes = await request(app)
      .post("/api/auth/forgot-password")
      .send({ identifier: "admin" });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.devResetToken).toBeTruthy();

    const resetRes = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: forgotRes.body.devResetToken, newPassword: "ResetAdmin@99" });
    expect(resetRes.status).toBe(200);

    const loginNew = await request(app)
      .post("/api/auth/login")
      .send({ username: "admin", password: "ResetAdmin@99" });
    expect(loginNew.status).toBe(200);
  });
});
