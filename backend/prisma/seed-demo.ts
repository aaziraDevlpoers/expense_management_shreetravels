import "dotenv/config";
import { PrismaClient, RecordStatus, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { calculateTripBalance, recalculateDriverLedger, toDecimal } from "../src/services/ledger.service";
import { generateNextEntryCode } from "../src/services/code-gen.service";
import { writeAuditLog } from "../src/services/audit.service";

const prisma = new PrismaClient();

async function main() {
  const bpoPasswordHash = await bcrypt.hash("Bpo@12345", 12);

  const admin = await prisma.user.findUniqueOrThrow({ where: { username: "admin" } });
  const bpo1 = await prisma.user.findUniqueOrThrow({ where: { username: "bpo1" } });
  const bpo2 = await prisma.user.upsert({
    where: { username: "bpo2" },
    update: {},
    create: {
      username: "bpo2",
      email: "bpo2@driverhisob.local",
      name: "BPO Operator 2",
      passwordHash: bpoPasswordHash,
      role: UserRole.BPO,
      isActive: true,
    },
  });

  const driverSeeds = [
    { code: "DRV-001", name: "BHARAT MAHAJAN", phone: "9822001001", opening: "1355.00" },
    { code: "DRV-002", name: "HARISH MALI", phone: "9822001002", opening: "921.00" },
    { code: "DRV-003", name: "GANESH SOLANKE", phone: "9822001003", opening: "-3273.00" },
    { code: "DRV-004", name: "SHUBHAM BOKAN", phone: "9822001004", opening: "115.00" },
    { code: "DRV-005", name: "SANJAY RAMDASI", phone: "9822001005", opening: "-879.00" },
    { code: "DRV-006", name: "SIDDHARTH PAWAR", phone: "9822001006", opening: "-2435.00" },
    { code: "DRV-007", name: "PRATIK KAMBLE", phone: "9822001007", opening: "-298.00" },
    { code: "DRV-008", name: "AMOL SAMGIR", phone: "9822001008", opening: "0.00" },
    { code: "DRV-009", name: "SAMADHAN AGAWANE", phone: "9822001009", opening: "0.00" },
    { code: "DRV-010", name: "VIKAS KAMBLE", phone: "9822001010", opening: "0.00" },
  ];

  const driverMap = new Map<string, string>();
  for (const d of driverSeeds) {
    const existing = await prisma.driver.findUnique({ where: { name: d.name } });
    if (existing) {
      driverMap.set(d.name, existing.id);
    } else {
      const rec = await prisma.driver.create({
        data: {
          driverCode: d.code,
          name: d.name,
          contactNumber: d.phone,
          joiningDate: new Date("2026-01-01T00:00:00.000Z"),
          openingBalance: d.opening,
          status: RecordStatus.ACTIVE,
          remarks: "Demo driver record",
        },
      });
      driverMap.set(d.name, rec.id);
      await writeAuditLog(prisma, {
        userId: admin.id,
        userName: admin.name,
        userRole: admin.role,
        action: "DRIVER_CREATE",
        entityType: "Driver",
        entityId: rec.id,
        updatedValues: { driverCode: rec.driverCode, name: rec.name, openingBalance: d.opening },
      });
    }
  }

  const vehicleSeeds = [
    { code: "VEH-001", reg: "9197", type: "Sedan (Dzire)" },
    { code: "VEH-002", reg: "4685", type: "SUV (Ertiga)" },
    { code: "VEH-003", reg: "3456", type: "SUV (Innova)" },
    { code: "VEH-004", reg: "3600", type: "Sedan (Aura)" },
    { code: "VEH-005", reg: "3369", type: "Sedan (Dzire)" },
    { code: "VEH-006", reg: "3669", type: "SUV (Innova)" },
    { code: "VEH-007", reg: "3195", type: "Hatchback" },
    { code: "VEH-008", reg: "9079", type: "SUV (Crysta)" },
  ];

  const vehicleMap = new Map<string, string>();
  for (const v of vehicleSeeds) {
    const existing = await prisma.vehicle.findUnique({ where: { registrationNumber: v.reg } });
    if (existing) {
      vehicleMap.set(v.reg, existing.id);
    } else {
      const rec = await prisma.vehicle.create({
        data: {
          vehicleCode: v.code,
          registrationNumber: v.reg,
          vehicleType: v.type,
          status: RecordStatus.ACTIVE,
        },
      });
      vehicleMap.set(v.reg, rec.id);
      await writeAuditLog(prisma, {
        userId: admin.id,
        userName: admin.name,
        userRole: admin.role,
        action: "VEHICLE_CREATE",
        entityType: "Vehicle",
        entityId: rec.id,
        updatedValues: { vehicleCode: rec.vehicleCode, registrationNumber: rec.registrationNumber },
      });
    }
  }

  const existingCount = await prisma.tripEntry.count();
  if (existingCount <= 6) {
    const extraTrips = [
      ...(existingCount === 0
        ? [
            {
              date: "2026-12-01",
              driver: "HARISH MALI",
              car: "9197",
              details: "LTR - CR + CO TO SASWAD RETURN - CR",
              offAdv: 630,
              custAdv: 0,
              daPay: 1200,
              fuel: 500,
              toll: 0,
              other: 130,
              da: 550,
              cashJama: 0,
              by: bpo1,
            },
            {
              date: "2026-12-02",
              driver: "BHARAT MAHAJAN",
              car: "4685",
              details: "CO TO SASWAD RETURN - CR",
              offAdv: 800,
              custAdv: 0,
              daPay: -1191,
              fuel: 454,
              toll: 0,
              other: 110,
              da: 400,
              cashJama: 0,
              by: bpo1,
            },
            {
              date: "2026-12-03",
              driver: "GANESH SOLANKE",
              car: "3456",
              details: "O/T KARJAT ASHRAM TO HADAPSAR DROP - CASH + CR",
              offAdv: 1200,
              custAdv: 1000,
              daPay: 0,
              fuel: 2200,
              toll: 0,
              other: 0,
              da: 400,
              cashJama: 0,
              by: bpo2,
            },
            {
              date: "2026-12-04",
              driver: "BHARAT MAHAJAN",
              car: "9197",
              details: "DROP - CR + PICKUP - CASH",
              offAdv: 1419,
              custAdv: 3750,
              daPay: 0,
              fuel: 1419,
              toll: 0,
              other: 0,
              da: 600,
              cashJama: 3750,
              by: bpo2,
            },
            {
              date: "2026-12-05",
              driver: "SHUBHAM BOKAN",
              car: "3600",
              details: "DROP - CASH + PICKUP - CR",
              offAdv: 2700,
              custAdv: 3800,
              daPay: 0,
              fuel: 2500,
              toll: 250,
              other: 0,
              da: 500,
              cashJama: 3500,
              by: bpo1,
            },
            {
              date: "2026-12-06",
              driver: "BHARAT MAHAJAN",
              car: "4685",
              details: "O/T 2 DYAS",
              offAdv: 1900,
              custAdv: 1000,
              daPay: 0,
              fuel: 2100,
              toll: 0,
              other: 0,
              da: 1100,
              cashJama: 0,
              by: admin,
            },
          ]
        : []),
      {
        date: "2026-12-07",
        driver: "SANJAY RAMDASI",
        car: "3369",
        details: "PUNE TO MUMBAI AIRPORT DROP - CR",
        offAdv: 2000,
        custAdv: 1500,
        daPay: 0,
        fuel: 1850,
        toll: 420,
        other: 80,
        da: 600,
        cashJama: 500,
        by: bpo1,
      },
      {
        date: "2026-12-08",
        driver: "SIDDHARTH PAWAR",
        car: "3669",
        details: "SHIRDI DARSHAN 2 DAYS - CASH",
        offAdv: 1500,
        custAdv: 4200,
        daPay: 0,
        fuel: 2900,
        toll: 340,
        other: 150,
        da: 900,
        cashJama: 1400,
        by: bpo2,
      },
      {
        date: "2026-12-09",
        driver: "PRATIK KAMBLE",
        car: "3195",
        details: "LOCAL 8HR/80KM CORPORATE DUTY",
        offAdv: 1000,
        custAdv: 0,
        daPay: 0,
        fuel: 650,
        toll: 60,
        other: 0,
        da: 300,
        cashJama: 0,
        by: bpo1,
      },
      {
        date: "2026-12-10",
        driver: "AMOL SAMGIR",
        car: "9079",
        details: "MAHABALESHWAR OUTSTATION 3 DAYS",
        offAdv: 3000,
        custAdv: 5000,
        daPay: 0,
        fuel: 4100,
        toll: 280,
        other: 200,
        da: 1500,
        cashJama: 2000,
        by: bpo2,
      },
      {
        date: "2026-12-11",
        driver: "SAMADHAN AGAWANE",
        car: "9197",
        details: "KOLHAPUR DROP + RETURN - CR",
        offAdv: 2500,
        custAdv: 0,
        daPay: 0,
        fuel: 2100,
        toll: 310,
        other: 0,
        da: 700,
        cashJama: 0,
        by: bpo1,
      },
      {
        date: "2026-12-12",
        driver: "VIKAS KAMBLE",
        car: "3369",
        details: "NASHIK ROUND TRIP - CASH",
        offAdv: 1200,
        custAdv: 2800,
        daPay: 0,
        fuel: 1950,
        toll: 220,
        other: 100,
        da: 650,
        cashJama: 1000,
        by: bpo2,
      },
    ];

    await prisma.$transaction(async (tx) => {
      const touchedDrivers = new Set<string>();
      let lastCreatedId: string | null = null;
      let lastCreatedDriverId: string | null = null;

      for (const t of extraTrips) {
        const driverId = driverMap.get(t.driver)!;
        const vehicleId = vehicleMap.get(t.car)!;
        const tripBalance = calculateTripBalance({
          offAdv: t.offAdv,
          custAdv: t.custAdv,
          daPay: t.daPay,
          fuel: t.fuel,
          tollParking: t.toll,
          other: t.other,
          da: t.da,
          cashJama: t.cashJama,
        });
        const entryCode = await generateNextEntryCode(tx);

        const created = await tx.tripEntry.create({
          data: {
            entryCode,
            date: new Date(`${t.date}T00:00:00.000Z`),
            driverId,
            vehicleId,
            tripDetails: t.details,
            offAdv: toDecimal(t.offAdv).toFixed(2),
            custAdv: toDecimal(t.custAdv).toFixed(2),
            daPay: toDecimal(t.daPay).toFixed(2),
            fuel: toDecimal(t.fuel).toFixed(2),
            tollParking: toDecimal(t.toll).toFixed(2),
            other: toDecimal(t.other).toFixed(2),
            da: toDecimal(t.da).toFixed(2),
            cashJama: toDecimal(t.cashJama).toFixed(2),
            tripBalance: tripBalance.toFixed(2),
            runningBalance: "0.00",
            remark: "Demo trip entry",
            createdById: t.by.id,
            updatedById: t.by.id,
          },
        });

        await writeAuditLog(tx, {
          userId: t.by.id,
          userName: t.by.name,
          userRole: t.by.role,
          action: "CREATE",
          entityType: "TripEntry",
          entityId: created.id,
          tripEntryId: created.id,
          updatedValues: {
            entryCode: created.entryCode,
            driver: t.driver,
            tripBalance: tripBalance.toFixed(2),
          },
        });

        touchedDrivers.add(driverId);
        lastCreatedId = created.id;
        lastCreatedDriverId = driverId;
      }

      // Add 1 sample historical edit audit log so Audit History has before/after diff
      if (lastCreatedId && lastCreatedDriverId) {
        const target = await tx.tripEntry.findUniqueOrThrow({ where: { id: lastCreatedId } });
        const nextFuel = toDecimal(target.fuel.toString()).plus(50);
        const nextBal = calculateTripBalance({
          offAdv: target.offAdv.toString(),
          custAdv: target.custAdv.toString(),
          daPay: target.daPay.toString(),
          fuel: nextFuel,
          tollParking: target.tollParking.toString(),
          other: target.other.toString(),
          da: target.da.toString(),
          cashJama: target.cashJama.toString(),
        });

        await tx.tripEntry.update({
          where: { id: target.id },
          data: {
            fuel: nextFuel.toFixed(2),
            tripBalance: nextBal.toFixed(2),
            updatedById: admin.id,
          },
        });

        await writeAuditLog(tx, {
          userId: admin.id,
          userName: admin.name,
          userRole: admin.role,
          action: "UPDATE",
          entityType: "TripEntry",
          entityId: target.id,
          tripEntryId: target.id,
          previousValues: { fuel: target.fuel.toString(), tripBalance: target.tripBalance.toString() },
          updatedValues: { fuel: nextFuel.toFixed(2), tripBalance: nextBal.toFixed(2) },
          reason: "Fuel receipt adjusted by ₹50 after bill verification",
        });
      }

      for (const driverId of touchedDrivers) {
        await recalculateDriverLedger(tx, driverId);
      }
    });
  }

  console.log("Demo data seeded successfully:", {
    drivers: await prisma.driver.count(),
    vehicles: await prisma.vehicle.count(),
    tripEntries: await prisma.tripEntry.count(),
    auditLogs: await prisma.auditLog.count(),
  });
}

main()
  .catch((err) => {
    console.error("Demo seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
