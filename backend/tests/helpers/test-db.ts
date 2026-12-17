import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { PrismaClient, UserRole } from "@prisma/client";

export function ensureTestEnvLoaded() {
  const testEnvPath = path.resolve(__dirname, "../../.env.test");
  const devEnvPath = path.resolve(__dirname, "../../.env");

  if (!fs.existsSync(testEnvPath) && fs.existsSync(devEnvPath)) {
    const parsed = dotenv.parse(fs.readFileSync(devEnvPath));
    const u = new URL(parsed.DATABASE_URL);
    u.pathname = "/driver_hisob_test";
    const lines = [
      `DATABASE_URL="${u.toString()}"`,
      `SESSION_SECRET="test-only-session-secret-at-least-32-chars-long-0001"`,
      `SESSION_TTL_HOURS="12"`,
      `COOKIE_SECURE="false"`,
      `COOKIE_SAME_SITE="lax"`,
      `LOGIN_MAX_ATTEMPTS="5"`,
      `LOGIN_WINDOW_MINUTES="15"`,
      `FRONTEND_ORIGIN="http://localhost:3000"`,
      `NODE_ENV="test"`,
    ];
    fs.writeFileSync(testEnvPath, lines.join("\n") + "\n", "utf8");
  }

  if (fs.existsSync(testEnvPath)) {
    dotenv.config({ path: testEnvPath, override: true });
  }
}

export function createTestPrismaClient() {
  ensureTestEnvLoaded();
  return new PrismaClient();
}

export async function resetTestDatabase(prisma: PrismaClient) {
  const dbUrl = process.env.DATABASE_URL || "";
  if (!dbUrl.includes("driver_hisob_test")) {
    throw new Error(
      `SAFETY ABORT: Refusing to truncate non-test database (${dbUrl}). Expected driver_hisob_test.`
    );
  }
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "AuditLog",
      "TripEntry",
      "PasswordResetToken",
      "Session",
      "LoginAttempt",
      "Driver",
      "Vehicle",
      "AppSetting",
      "User"
    RESTART IDENTITY CASCADE
  `);
}

export async function seedTestUsers(prisma: PrismaClient) {
  const adminHash = await bcrypt.hash("Admin@12345", 10);
  const bpoHash = await bcrypt.hash("Bpo@12345", 10);

  const admin = await prisma.user.create({
    data: {
      username: "admin",
      email: "admin@test.local",
      name: "Test Admin",
      passwordHash: adminHash,
      role: UserRole.ADMIN,
      isActive: true,
    },
  });

  const bpo = await prisma.user.create({
    data: {
      username: "bpo1",
      email: "bpo1@test.local",
      name: "Test BPO",
      passwordHash: bpoHash,
      role: UserRole.BPO,
      isActive: true,
    },
  });

  return { admin, bpo };
}
