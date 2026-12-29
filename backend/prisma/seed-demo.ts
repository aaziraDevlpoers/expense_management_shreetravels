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
              daPay: 0,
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
              daPay: 0,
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
            startKm: "0.00",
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

  const existingCarEntries = await prisma.carEntry.count();
  if (existingCarEntries === 0) {
    const carRows = [
      {
        code: "CAR-00001",
        type: "TRIP" as const,
        date: "2026-12-01",
        car: "3369",
        startKm: 171326,
        driver: "BHARAT MAHAJAN",
        details: "O/T PUNE TO ICHALKARANJI RETURN",
        credit: 6030,
        cash: 2000,
        fuel: 2767,
        toll: 530,
        other: 450,
        da: 500,
        fixed: 0,
      },
      {
        code: "CAR-00002",
        type: "TRIP" as const,
        date: "2026-12-02",
        car: "3369",
        startKm: 171840,
        driver: "KIRAN",
        details: "8/80-CR",
        credit: 3500,
        cash: 0,
        fuel: 718,
        toll: 0,
        other: 0,
        da: 300,
        fixed: 0,
      },
      {
        code: "CAR-00003",
        type: "TRIP" as const,
        date: "2026-12-03",
        car: "3369",
        startKm: 171903,
        driver: "KIRAN",
        details: "DROP + PICKUP - CR",
        credit: 9039,
        cash: 0,
        fuel: 1532,
        toll: 890,
        other: 0,
        da: 600,
        fixed: 0,
      },
      {
        code: "CAR-00004",
        type: "TRIP" as const,
        date: "2026-12-07",
        car: "3369",
        startKm: 172957,
        driver: "KIRAN",
        details: "DROP-CASH + PICKUP - CR",
        credit: 3050,
        cash: 1400,
        fuel: 1754,
        toll: 640,
        other: 0,
        da: 500,
        fixed: 0,
      },
      {
        code: "CAR-00005",
        type: "FIXED" as const,
        date: "2026-12-01",
        car: "3369",
        startKm: 0,
        driver: "",
        details: "Tyre & Battery Replacement",
        credit: 0,
        cash: 0,
        fuel: 0,
        toll: 0,
        other: 0,
        da: 0,
        fixed: 4500,
      },
      {
        code: "CAR-00006",
        type: "TRIP" as const,
        date: "2026-12-05",
        car: "4685",
        startKm: 84210,
        driver: "BHARAT MAHAJAN",
        details: "MUMBAI AIRPORT DROP + PICKUP",
        credit: 5800,
        cash: 1200,
        fuel: 2150,
        toll: 480,
        other: 120,
        da: 500,
        fixed: 0,
      },
      {
        code: "CAR-00007",
        type: "FIXED" as const,
        date: "2026-12-05",
        car: "4685",
        startKm: 0,
        driver: "",
        details: "Scheduled Servicing & Oil Change",
        credit: 0,
        cash: 0,
        fuel: 0,
        toll: 0,
        other: 0,
        da: 0,
        fixed: 4500,
      },
      {
        code: "CAR-00008",
        type: "TRIP" as const,
        date: "2026-12-08",
        car: "3600",
        startKm: 62410,
        driver: "SHUBHAM BOKAN",
        details: "CORPORATE FULL DAY DUTY - CR",
        credit: 4200,
        cash: 0,
        fuel: 1180,
        toll: 140,
        other: 0,
        da: 400,
        fixed: 0,
      },
      {
        code: "CAR-00009",
        type: "TRIP" as const,
        date: "2026-12-10",
        car: "3669",
        startKm: 51200,
        driver: "SIDDHARTH PAWAR",
        details: "SHIRDI 2 DAYS RETURN",
        credit: 6500,
        cash: 2500,
        fuel: 2900,
        toll: 340,
        other: 150,
        da: 800,
        fixed: 0,
      },
      {
        code: "CAR-00010",
        type: "TRIP" as const,
        date: "2026-12-11",
        car: "3195",
        startKm: 41890,
        driver: "PRATIK KAMBLE",
        details: "LOCAL 8HR/80KM CORPORATE",
        credit: 3200,
        cash: 500,
        fuel: 890,
        toll: 60,
        other: 0,
        da: 300,
        fixed: 0,
      },
    ];

    for (const r of carRows) {
      const vehicleId = vehicleMap.get(r.car);
      if (!vehicleId) continue;
      const totalSale = r.type === "FIXED" ? 0 : r.credit + r.cash;
      const totalExpense = r.type === "FIXED" ? r.fixed : r.fuel + r.toll + r.other + r.da;
      const tripBalance = totalSale - totalExpense;
      await prisma.carEntry.create({
        data: {
          entryCode: r.code,
          entryType: r.type,
          date: new Date(`${r.date}T00:00:00.000Z`),
          vehicleId,
          driverName: r.driver || null,
          startKm: String(r.startKm),
          details: r.details,
          creditSale: String(r.credit),
          cashSale: String(r.cash),
          totalSale: String(totalSale),
          fuel: String(r.fuel),
          toll: String(r.toll),
          other: String(r.other),
          da: String(r.da),
          fixedExpense: String(r.fixed),
          totalExpense: String(totalExpense),
          tripBalance: String(tripBalance),
          createdById: admin.id,
          updatedById: admin.id,
        },
      });
    }
  }

  const existingOfficeExpenses = await prisma.officeExpense.count();
  if (existingOfficeExpenses === 0) {
    const offRows = [
      { code: "OFF-00001", category: "MAINTENANCE" as const, date: "2026-12-02", car: "3600", title: "Car Service Only", details: "Innova Crysta regular service", paymentMode: "Cash", amount: 5000, extraData: { labourPay: 5000, outsideParts: 0 } },
      { code: "OFF-00002", category: "MAINTENANCE" as const, date: "2026-12-04", car: "3369", title: "Car Service Only", details: "Toyota Rumion 10k service", paymentMode: "Online", amount: 4500, extraData: { labourPay: 4500, outsideParts: 0 } },
      { code: "OFF-00003", category: "PAPERS" as const, date: "2026-12-03", car: "3600", title: "Permit & Fitness", details: "Annual RTO paper renewal", paymentMode: "Online", amount: 7000, extraData: { expDate: "2027-12-03" } },
      { code: "OFF-00004", category: "PAPERS" as const, date: "2026-12-06", car: "3369", title: "Comprehensive Insurance", details: "Annual policy renewal", paymentMode: "Online", amount: 6000, extraData: { expDate: "2027-12-06" } },
      { code: "OFF-00005", category: "RENT_BILLS" as const, date: "2026-12-01", car: null, title: "Office Rent", details: "SHREE TRAVELS", paymentMode: "Bank", amount: 13000, extraData: {} },
      { code: "OFF-00006", category: "RENT_BILLS" as const, date: "2026-12-05", car: null, title: "Light Bill All", details: "Office + Home electricity", paymentMode: "Online", amount: 6700, extraData: {} },
      { code: "OFF-00007", category: "RENT_BILLS" as const, date: "2026-12-10", car: null, title: "Postpaid Mobile Bill", details: "Airtel + VI + Jio", paymentMode: "Online", amount: 3900, extraData: {} },
      { code: "OFF-00008", category: "RENT_BILLS" as const, date: "2026-12-12", car: null, title: "Food & Tea Office", details: "Staff tea & office stationery", paymentMode: "Cash", amount: 4000, extraData: {} },
      { code: "OFF-00009", category: "OPERATING_PAY" as const, date: "2026-12-05", car: "3600", title: "Monthly Operating Pay", details: "Car 3600 operating", paymentMode: "Online", amount: 1000, extraData: {} },
      { code: "OFF-00010", category: "OPERATING_PAY" as const, date: "2026-12-05", car: "3369", title: "Monthly Operating Pay", details: "Car 3369 operating", paymentMode: "Online", amount: 1000, extraData: {} },
      { code: "OFF-00011", category: "SALARY" as const, date: "2026-12-01", car: null, title: "SWAPNA RANHBARE", details: "Office Staff Salary", paymentMode: "Bank", amount: 16250, extraData: { basic: 15000, da: 0, workingDays: 30 } },
      { code: "OFF-00012", category: "SALARY" as const, date: "2026-12-01", car: null, title: "BHARAT MAHAJAN", details: "Driver Monthly Salary", paymentMode: "Bank", amount: 25700, extraData: { basic: 15000, da: 10700, workingDays: 30 } },
      { code: "OFF-00013", category: "SALARY" as const, date: "2026-12-01", car: null, title: "HARISH MALI", details: "Driver Monthly Salary", paymentMode: "Bank", amount: 27250, extraData: { basic: 15000, da: 12250, workingDays: 30 } },
      { code: "OFF-00014", category: "LOAN_EMI" as const, date: "2026-12-09", car: "3600", title: "AU FINANCE", details: "Car 3600 EMI", paymentMode: "Auto Debit", amount: 36000, extraData: { emiDate: "9", loanAmount: 1627000, balanceLoan: 1091000, emiAmount: 36000, paidEmi: 36000 } },
      { code: "OFF-00015", category: "LOAN_EMI" as const, date: "2026-12-07", car: "3369", title: "SAMPADA BANK", details: "Car 3369 EMI", paymentMode: "Auto Debit", amount: 23000, extraData: { emiDate: "7", loanAmount: 977000, balanceLoan: 767000, emiAmount: 23000, paidEmi: 23000 } },
      { code: "OFF-00016", category: "OUTSIDE_CAR_SALE" as const, date: "2026-12-10", car: null, title: "Outside Car Commission", details: "10% commission on outside bookings", paymentMode: "Online", amount: 22497.7, extraData: {} },
    ];

    for (const o of offRows) {
      await prisma.officeExpense.create({
        data: {
          entryCode: o.code,
          category: o.category,
          date: new Date(`${o.date}T00:00:00.000Z`),
          vehicleId: o.car ? vehicleMap.get(o.car) || null : null,
          title: o.title,
          details: o.details,
          paymentMode: o.paymentMode,
          amount: String(o.amount),
          extraData: o.extraData,
          createdById: admin.id,
          updatedById: admin.id,
        },
      });
    }
  }

  console.log("Demo data seeded successfully:", {
    drivers: await prisma.driver.count(),
    vehicles: await prisma.vehicle.count(),
    tripEntries: await prisma.tripEntry.count(),
    carEntries: await prisma.carEntry.count(),
    officeExpenses: await prisma.officeExpense.count(),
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
