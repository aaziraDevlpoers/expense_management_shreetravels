import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import { ensureTestEnvLoaded } from "./test-db";

async function main() {
  ensureTestEnvLoaded();
  const testEnvPath = path.resolve(__dirname, "../../.env.test");
  const parsed = dotenv.parse(fs.readFileSync(testEnvPath));
  const adminUrl = new URL(parsed.DATABASE_URL);
  adminUrl.pathname = "/postgres";

  const p = new PrismaClient({ datasources: { db: { url: adminUrl.toString() } } });
  try {
    await p.$executeRawUnsafe("CREATE DATABASE driver_hisob_test");
    console.log("Created database driver_hisob_test");
  } catch {
    console.log("Database driver_hisob_test already exists");
  } finally {
    await p.$disconnect();
  }
}

main();
