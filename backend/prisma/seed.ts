import "dotenv/config";
import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Admin@12345";
  const bpoPassword = process.env.SEED_BPO_PASSWORD || "Bpo@12345";

  const adminHash = await bcrypt.hash(adminPassword, 12);
  const bpoHash = await bcrypt.hash(bpoPassword, 12);

  const admin = await prisma.user.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      username: "admin",
      email: "admin@driverhisob.local",
      name: "System Administrator",
      passwordHash: adminHash,
      role: UserRole.ADMIN,
      isActive: true,
    },
  });

  const bpo = await prisma.user.upsert({
    where: { username: "bpo1" },
    update: {},
    create: {
      username: "bpo1",
      email: "bpo1@driverhisob.local",
      name: "BPO Operator 1",
      passwordHash: bpoHash,
      role: UserRole.BPO,
      isActive: true,
    },
  });

  const defaultSettings = [
    { key: "companyName", value: "Travel Agency — Driver Hisob" },
    { key: "currencySymbol", value: "₹" },
    { key: "sessionTtlHours", value: "12" },
    { key: "defaultPageSize", value: "25" },
  ];

  for (const setting of defaultSettings) {
    await prisma.appSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }

  console.log("Seed completed:", {
    admin: admin.username,
    bpo: bpo.username,
    settingsCount: defaultSettings.length,
  });
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
