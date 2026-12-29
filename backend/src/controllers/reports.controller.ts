import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { handleApiError, requireAuth } from "../middleware/auth";
import { getDriverSummaryData } from "../services/summary.service";
import { toDecimal } from "../services/ledger.service";
import { updateSettingsSchema } from "../validators/schemas";
import { writeAuditLog } from "../services/audit.service";

export async function getSummary(req: Request, res: Response) {
  try {
    await requireAuth(req, ["ADMIN", "BPO"]);
    const data = await getDriverSummaryData({
      fromDate: req.query.fromDate as string | undefined,
      toDate: req.query.toDate as string | undefined,
      search: req.query.search as string | undefined,
      status: req.query.status as string | undefined,
    });
    return res.json(data);
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function getDashboard(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN", "BPO"]);
    const fromDate = req.query.fromDate as string | undefined;
    const toDate = req.query.toDate as string | undefined;

    const entryWhere: Record<string, unknown> = {};
    if (fromDate || toDate) {
      entryWhere.date = {
        ...(fromDate ? { gte: new Date(fromDate) } : {}),
        ...(toDate ? { lte: new Date(toDate) } : {}),
      };
    }

    const [
      totalDrivers,
      activeDrivers,
      totalBpoEmployees,
      totalTripEntries,
      entrySums,
      recentEntries,
      summaryData,
      recentActivities,
    ] = await Promise.all([
      prisma.driver.count(),
      prisma.driver.count({ where: { status: "ACTIVE" } }),
      prisma.user.count({ where: { role: "BPO", isActive: true } }),
      prisma.tripEntry.count({ where: entryWhere }),
      prisma.tripEntry.aggregate({
        where: entryWhere,
        _sum: {
          offAdv: true,
          custAdv: true,
          fuel: true,
          tollParking: true,
          other: true,
          da: true,
          cashJama: true,
          tripBalance: true,
        },
      }),
      prisma.tripEntry.findMany({
        where: entryWhere,
        orderBy: [{ createdAt: "desc" }],
        take: 10,
        include: {
          driver: { select: { id: true, name: true, driverCode: true } },
          vehicle: { select: { id: true, registrationNumber: true } },
          createdBy: { select: { id: true, name: true, username: true } },
        },
      }),
      getDriverSummaryData({ fromDate, toDate }),
      ctx.user.role === "ADMIN"
        ? prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 15 })
        : Promise.resolve([]),
    ]);

    return res.json({
      metrics: {
        totalDrivers,
        activeDrivers,
        totalBpoEmployees,
        totalTripEntries,
        totalOfficeAdvances: toDecimal(entrySums._sum.offAdv?.toString()).toFixed(2),
        totalCustomerAdvances: toDecimal(entrySums._sum.custAdv?.toString()).toFixed(2),
        totalFuelExpenses: toDecimal(entrySums._sum.fuel?.toString()).toFixed(2),
        totalTollParking: toDecimal(entrySums._sum.tollParking?.toString()).toFixed(2),
        totalOtherExpenses: toDecimal(entrySums._sum.other?.toString()).toFixed(2),
        totalDa: toDecimal(entrySums._sum.da?.toString()).toFixed(2),
        totalCashJama: toDecimal(entrySums._sum.cashJama?.toString()).toFixed(2),
        overallNetDriverBalance: summaryData.totals.netBalance,
      },
      driverBalances: summaryData.rows,
      recentEntries: recentEntries.map((e) => ({
        ...e,
        date: e.date.toISOString().slice(0, 10),
        offAdv: e.offAdv.toString(),
        custAdv: e.custAdv.toString(),
        startKm: e.startKm.toString(),
        fuel: e.fuel.toString(),
        tollParking: e.tollParking.toString(),
        other: e.other.toString(),
        da: e.da.toString(),
        cashJama: e.cashJama.toString(),
        tripBalance: e.tripBalance.toString(),
        runningBalance: e.runningBalance.toString(),
      })),
      recentActivities,
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function getReports(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN", "BPO"]);
    const fromDate = req.query.fromDate as string | undefined;
    const toDate = req.query.toDate as string | undefined;

    const entryWhere: Record<string, unknown> = {};
    if (fromDate || toDate) {
      entryWhere.date = {
        ...(fromDate ? { gte: new Date(fromDate) } : {}),
        ...(toDate ? { lte: new Date(toDate) } : {}),
      };
    }

    const [driverSummary, vehicles, vehicleGroups, entriesForDates, bpoUsers] =
      await Promise.all([
        getDriverSummaryData({ fromDate, toDate }),
        prisma.vehicle.findMany({ orderBy: { registrationNumber: "asc" } }),
        prisma.tripEntry.groupBy({
          by: ["vehicleId"],
          where: entryWhere,
          _count: { id: true },
          _sum: {
            offAdv: true,
            custAdv: true,
            fuel: true,
            tollParking: true,
            other: true,
            da: true,
            cashJama: true,
            tripBalance: true,
          },
        }),
        prisma.tripEntry.groupBy({
          by: ["date"],
          where: entryWhere,
          _count: { id: true },
          _sum: {
            offAdv: true,
            custAdv: true,
            fuel: true,
            tollParking: true,
            other: true,
            da: true,
            cashJama: true,
            tripBalance: true,
          },
          orderBy: { date: "desc" },
          take: 60,
        }),
        ctx.user.role === "ADMIN"
          ? prisma.user.findMany({
              where: { role: { in: ["BPO", "ADMIN"] } },
              select: {
                id: true,
                username: true,
                name: true,
                role: true,
                _count: {
                  select: {
                    createdEntries: true,
                    updatedEntries: true,
                    auditLogs: true,
                  },
                },
              },
              orderBy: { name: "asc" },
            })
          : Promise.resolve([]),
      ]);

    const vehicleAggMap = new Map(vehicleGroups.map((g) => [g.vehicleId, g]));
    const vehicleWise = vehicles.map((v) => {
      const g = vehicleAggMap.get(v.id);
      return {
        vehicleId: v.id,
        vehicleCode: v.vehicleCode,
        registrationNumber: v.registrationNumber,
        vehicleType: v.vehicleType,
        status: v.status,
        tripCount: g?._count.id ?? 0,
        fuel: toDecimal(g?._sum.fuel?.toString()).toFixed(2),
        tollParking: toDecimal(g?._sum.tollParking?.toString()).toFixed(2),
        other: toDecimal(g?._sum.other?.toString()).toFixed(2),
        offAdv: toDecimal(g?._sum.offAdv?.toString()).toFixed(2),
        custAdv: toDecimal(g?._sum.custAdv?.toString()).toFixed(2),
        cashJama: toDecimal(g?._sum.cashJama?.toString()).toFixed(2),
        tripBalance: toDecimal(g?._sum.tripBalance?.toString()).toFixed(2),
      };
    });

    const dateWise = entriesForDates.map((d) => ({
      date: d.date.toISOString().slice(0, 10),
      tripCount: d._count.id,
      offAdv: toDecimal(d._sum.offAdv?.toString()).toFixed(2),
      custAdv: toDecimal(d._sum.custAdv?.toString()).toFixed(2),
      fuel: toDecimal(d._sum.fuel?.toString()).toFixed(2),
      tollParking: toDecimal(d._sum.tollParking?.toString()).toFixed(2),
      other: toDecimal(d._sum.other?.toString()).toFixed(2),
      da: toDecimal(d._sum.da?.toString()).toFixed(2),
      cashJama: toDecimal(d._sum.cashJama?.toString()).toFixed(2),
      tripBalance: toDecimal(d._sum.tripBalance?.toString()).toFixed(2),
    }));

    return res.json({
      driverWise: driverSummary,
      vehicleWise,
      dateWise,
      bpoActivity: bpoUsers,
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function getAuditLogs(req: Request, res: Response) {
  try {
    await requireAuth(req, ["ADMIN"]);
    const action = req.query.action as string | undefined;
    const entityType = req.query.entityType as string | undefined;
    const userId = req.query.userId as string | undefined;
    const fromDate = req.query.fromDate as string | undefined;
    const toDate = req.query.toDate as string | undefined;
    const search = (req.query.search as string | undefined)?.trim();
    const page = Math.max(1, Number(req.query.page || "1"));
    const pageSize = Math.min(200, Math.max(10, Number(req.query.pageSize || "50")));

    const where: Record<string, unknown> = {};
    if (action) where.action = action;
    if (entityType) where.entityType = entityType;
    if (userId) where.userId = userId;
    if (fromDate || toDate) {
      where.createdAt = {
        ...(fromDate ? { gte: new Date(fromDate) } : {}),
        ...(toDate ? { lte: new Date(`${toDate}T23:59:59.999Z`) } : {}),
      };
    }
    if (search) {
      where.OR = [
        { userName: { contains: search, mode: "insensitive" } },
        { reason: { contains: search, mode: "insensitive" } },
        { entityId: { contains: search, mode: "insensitive" } },
      ];
    }

    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return res.json({
      logs,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function getSettings(req: Request, res: Response) {
  try {
    await requireAuth(req, ["ADMIN", "BPO"]);
    const rows = await prisma.appSetting.findMany();
    const settings: Record<string, string> = {};
    for (const r of rows) settings[r.key] = r.value;
    return res.json({ settings });
  } catch (error) {
    return handleApiError(res, error);
  }
}


export async function updateSettings(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const parsed = updateSettingsSchema.parse(req.body);

    const updates: Array<{ key: string; value: string }> = [];
    if (parsed.companyName !== undefined) updates.push({ key: "companyName", value: parsed.companyName });
    if (parsed.currencySymbol !== undefined) updates.push({ key: "currencySymbol", value: parsed.currencySymbol });
    if (parsed.sessionTtlHours !== undefined) updates.push({ key: "sessionTtlHours", value: String(parsed.sessionTtlHours) });
    if (parsed.defaultPageSize !== undefined) updates.push({ key: "defaultPageSize", value: String(parsed.defaultPageSize) });

    await prisma.$transaction(async (tx) => {
      for (const item of updates) {
        await tx.appSetting.upsert({
          where: { key: item.key },
          update: { value: item.value, updatedById: ctx.user.id },
          create: { key: item.key, value: item.value, updatedById: ctx.user.id },
        });
      }

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "SETTINGS_UPDATE",
        entityType: "AppSetting",
        entityId: "global",
        updatedValues: parsed,
      });
    });

    const rows = await prisma.appSetting.findMany();
    const settings: Record<string, string> = {};
    for (const r of rows) settings[r.key] = r.value;
    return res.json({ settings });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function getCompanyReport(req: Request, res: Response) {
  try {
    await requireAuth(req, ["ADMIN", "BPO"]);

    const month = (req.query.month as string | undefined)?.trim();
    const vehicleId = (req.query.vehicleId as string | undefined)?.trim();
    const rawFuelRate = Number(req.query.fuelRate || "93");
    const fuelRate = Number.isFinite(rawFuelRate)
      ? Math.min(1000, Math.max(1, rawFuelRate))
      : 93;

    let dateFilter: { gte: Date; lte: Date } | undefined;
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [y, m] = month.split("-").map(Number);
      dateFilter = {
        gte: new Date(Date.UTC(y, m - 1, 1)),
        lte: new Date(Date.UTC(y, m, 0)),
      };
    }

    const [vehicles, carEntries, tripEntries, officeExpenses] = await Promise.all([
      prisma.vehicle.findMany({ orderBy: { registrationNumber: "asc" } }),
      prisma.carEntry.findMany({
        where: dateFilter ? { date: dateFilter } : undefined,
        include: { vehicle: { select: { id: true, registrationNumber: true, vehicleType: true } } },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      }),
      prisma.tripEntry.findMany({
        where: dateFilter ? { date: dateFilter } : undefined,
        select: {
          vehicleId: true,
          startKm: true,
          fuel: true,
          tollParking: true,
          other: true,
          createdAt: true,
        },
      }),
      prisma.officeExpense.findMany({
        where: dateFilter ? { date: dateFilter } : undefined,
        include: { vehicle: { select: { id: true, registrationNumber: true, vehicleType: true } } },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      }),
    ]);

    const recentCutoff = Date.now() - 24 * 60 * 60 * 1000;
    const isRecentDate = (d: Date) => d.getTime() >= recentCutoff;

    const vehicleStats = new Map<
      string,
      {
        vehicleId: string;
        carName: string;
        number: string;
        cashSale: number;
        creditSale: number;
        totalSale: number;
        fuel: number;
        toll: number;
        other: number;
        kms: number[];
        recentSale: boolean;
        recentFuel: boolean;
        recentToll: boolean;
      }
    >();

    for (const v of vehicles) {
      vehicleStats.set(v.id, {
        vehicleId: v.id,
        carName: `${v.vehicleType} - ${v.registrationNumber}`,
        number: v.registrationNumber,
        cashSale: 0,
        creditSale: 0,
        totalSale: 0,
        fuel: 0,
        toll: 0,
        other: 0,
        kms: [],
        recentSale: false,
        recentFuel: false,
        recentToll: false,
      });
    }

    for (const c of carEntries) {
      const s = vehicleStats.get(c.vehicleId);
      if (!s) continue;
      if (c.entryType === "TRIP") {
        s.cashSale += Number(c.cashSale.toString());
        s.creditSale += Number(c.creditSale.toString());
        s.totalSale += Number(c.totalSale.toString());
        s.fuel += Number(c.fuel.toString());
        s.toll += Number(c.toll.toString());
        s.other += Number(c.other.toString());
        const km = Number(c.startKm.toString());
        if (km > 0) s.kms.push(km);
        if (isRecentDate(c.createdAt)) {
          if (Number(c.totalSale.toString()) !== 0) s.recentSale = true;
          if (Number(c.fuel.toString()) !== 0) s.recentFuel = true;
          if (Number(c.toll.toString()) !== 0 || Number(c.other.toString()) !== 0) s.recentToll = true;
        }
      }
    }

    for (const t of tripEntries) {
      const s = vehicleStats.get(t.vehicleId);
      if (!s) continue;
      s.fuel += Number(t.fuel.toString());
      s.toll += Number(t.tollParking.toString());
      s.other += Number(t.other.toString());
      const km = Number(t.startKm.toString());
      if (km > 0) s.kms.push(km);
      if (isRecentDate(t.createdAt)) {
        if (Number(t.fuel.toString()) !== 0) s.recentFuel = true;
        if (Number(t.tollParking.toString()) !== 0 || Number(t.other.toString()) !== 0) s.recentToll = true;
      }
    }

    const monthlySaleRows = Array.from(vehicleStats.values()).map((s, idx) => ({
      no: idx + 1,
      vehicleId: s.vehicleId,
      carName: s.carName,
      number: s.number,
      cash: s.cashSale.toFixed(2),
      credit: s.creditSale.toFixed(2),
      total: s.totalSale.toFixed(2),
      isRecent: s.recentSale,
    }));

    const outsideCarSales = officeExpenses
      .filter((e) => e.category === "OUTSIDE_CAR_SALE")
      .map((e) => ({
        id: e.id,
        title: e.title,
        details: e.details || "",
        amount: Number(e.amount.toString()),
        isRecent: isRecentDate(e.createdAt),
      }));
    const outsideSaleTotal = outsideCarSales.reduce((acc, x) => acc + x.amount, 0);

    const fuelRows = Array.from(vehicleStats.values()).map((s, idx) => {
      const qty = s.fuel / fuelRate;
      const sortedKms = [...s.kms].sort((a, b) => a - b);
      const totalKm =
        sortedKms.length >= 2 ? sortedKms[sortedKms.length - 1] - sortedKms[0] : 0;
      const kmPerLiter = qty > 0 && totalKm > 0 ? totalKm / qty : 0;
      const rsPerKm = totalKm > 0 ? s.fuel / totalKm : 0;
      return {
        no: idx + 1,
        vehicleId: s.vehicleId,
        carName: s.carName,
        number: s.number,
        rsPerLiter: fuelRate.toFixed(2),
        cash: s.fuel.toFixed(2),
        quantity: qty.toFixed(2),
        totalKm: String(Math.round(totalKm)),
        avgPerLiter: kmPerLiter.toFixed(2),
        rsPerKm: rsPerKm.toFixed(2),
        total: s.fuel.toFixed(2),
        isRecent: s.recentFuel,
      };
    });

    const tollOtherRows = Array.from(vehicleStats.values()).map((s, idx) => ({
      no: idx + 1,
      vehicleId: s.vehicleId,
      carName: s.carName,
      number: s.number,
      tollParking: s.toll.toFixed(2),
      other: s.other.toFixed(2),
      total: (s.toll + s.other).toFixed(2),
      isRecent: s.recentToll,
    }));

    const mapOfficeRows = (cat: string) =>
      officeExpenses
        .filter((e) => e.category === cat)
        .map((e, idx) => ({
          no: idx + 1,
          id: e.id,
          entryCode: e.entryCode,
          date: e.date.toISOString().slice(0, 10),
          carName: e.vehicle
            ? `${e.vehicle.vehicleType} - ${e.vehicle.registrationNumber}`
            : e.title,
          number: e.vehicle?.registrationNumber || "—",
          title: e.title,
          details: e.details || "",
          paymentMode: e.paymentMode || "",
          amount: Number(e.amount.toString()).toFixed(2),
          extraData: (e.extraData as Record<string, unknown> | null) || {},
          isRecent: isRecentDate(e.createdAt),
        }));

    const fixedCarMaintenance = carEntries
      .filter((c) => c.entryType === "FIXED")
      .map((c, idx) => ({
        no: idx + 1,
        id: c.id,
        entryCode: c.entryCode,
        date: c.date.toISOString().slice(0, 10),
        carName: `${c.vehicle.vehicleType} - ${c.vehicle.registrationNumber}`,
        number: c.vehicle.registrationNumber,
        title: c.details,
        details: "Fixed Car Monthly Expense",
        paymentMode: "Car Entry",
        amount: Number(c.fixedExpense.toString()).toFixed(2),
        extraData: {},
        isRecent: isRecentDate(c.createdAt),
      }));

    const maintenance = [
      ...mapOfficeRows("MAINTENANCE"),
      ...fixedCarMaintenance,
    ].map((r, idx) => ({ ...r, no: idx + 1 }));
    const papers = mapOfficeRows("PAPERS");
    const rentBills = [
      ...mapOfficeRows("RENT_BILLS"),
      ...mapOfficeRows("OTHER"),
    ];
    const operatingPay = mapOfficeRows("OPERATING_PAY");
    const salaries = mapOfficeRows("SALARY");
    const loans = mapOfficeRows("LOAN_EMI");

    const sumNum = (arr: Array<{ amount: string }>) =>
      arr.reduce((acc, r) => acc + Number(r.amount), 0);

    const totalCarSale = monthlySaleRows.reduce((acc, r) => acc + Number(r.total), 0);
    const grandTotalSale = totalCarSale + outsideSaleTotal;

    const totalFuel = fuelRows.reduce((acc, r) => acc + Number(r.total), 0);
    const totalTollOther = tollOtherRows.reduce((acc, r) => acc + Number(r.total), 0);
    const totalMaintenance = sumNum(maintenance);
    const totalPapers = sumNum(papers);
    const totalRentBills = sumNum(rentBills);
    const totalOperatingPay = sumNum(operatingPay);
    const totalSalaries = sumNum(salaries);
    const totalLoans = sumNum(loans);

    const grandTotalExpenses =
      totalFuel +
      totalTollOther +
      totalMaintenance +
      totalPapers +
      totalRentBills +
      totalOperatingPay +
      totalSalaries +
      totalLoans;

    // Particular Car Sheet (PDF 2 style)
    let particularCarSheet = null;
    if (vehicleId) {
      const targetVehicle = vehicles.find((v) => v.id === vehicleId);
      const carTrips = carEntries
        .filter((c) => c.vehicleId === vehicleId && c.entryType === "TRIP")
        .map((c) => ({
          id: c.id,
          date: c.date.toISOString().slice(0, 10),
          startKm: c.startKm.toString(),
          driverName: c.driverName || "—",
          details: c.details,
          creditSale: c.creditSale.toString(),
          cashSale: c.cashSale.toString(),
          fuel: c.fuel.toString(),
          toll: c.toll.toString(),
          other: c.other.toString(),
          da: c.da.toString(),
          tripBalance: c.tripBalance.toString(),
          isRecent: isRecentDate(c.createdAt),
        }));

      const carFixedItems = [
        ...carEntries
          .filter((c) => c.vehicleId === vehicleId && c.entryType === "FIXED")
          .map((c) => ({
            label: c.details,
            date: c.date.toISOString().slice(0, 10),
            amount: Number(c.fixedExpense.toString()).toFixed(2),
            isRecent: isRecentDate(c.createdAt),
          })),
        ...officeExpenses
          .filter((e) => e.vehicleId === vehicleId)
          .map((e) => ({
            label: `${e.category.replace(/_/g, " ")} — ${e.title}`,
            date: e.date.toISOString().slice(0, 10),
            amount: Number(e.amount.toString()).toFixed(2),
            isRecent: isRecentDate(e.createdAt),
          })),
      ];

      const carCredit = carTrips.reduce((s, r) => s + Number(r.creditSale), 0);
      const carCash = carTrips.reduce((s, r) => s + Number(r.cashSale), 0);
      const carFuel = carTrips.reduce((s, r) => s + Number(r.fuel), 0);
      const carToll = carTrips.reduce((s, r) => s + Number(r.toll), 0);
      const carOther = carTrips.reduce((s, r) => s + Number(r.other), 0);
      const carDa = carTrips.reduce((s, r) => s + Number(r.da), 0);
      const carTripProfit = carTrips.reduce((s, r) => s + Number(r.tripBalance), 0);
      const carFixedTotal = carFixedItems.reduce((s, r) => s + Number(r.amount), 0);

      particularCarSheet = {
        vehicle: targetVehicle,
        trips: carTrips,
        fixedExpenses: carFixedItems,
        totals: {
          creditSale: carCredit.toFixed(2),
          cashSale: carCash.toFixed(2),
          totalSale: (carCredit + carCash).toFixed(2),
          fuel: carFuel.toFixed(2),
          toll: carToll.toFixed(2),
          other: carOther.toFixed(2),
          da: carDa.toFixed(2),
          tripProfit: carTripProfit.toFixed(2),
          fixedTotal: carFixedTotal.toFixed(2),
          netProfit: (carTripProfit - carFixedTotal).toFixed(2),
        },
      };
    }

    return res.json({
      month: month || "ALL",
      fuelRate: fuelRate.toFixed(2),
      monthlySale: {
        rows: monthlySaleRows,
        outsideCarSales,
        totalCarSale: totalCarSale.toFixed(2),
        outsideSaleTotal: outsideSaleTotal.toFixed(2),
        grandTotalSale: grandTotalSale.toFixed(2),
      },
      fuelDetails: {
        rows: fuelRows,
        totalFuel: totalFuel.toFixed(2),
      },
      tollOther: {
        rows: tollOtherRows,
        totalTollOther: totalTollOther.toFixed(2),
      },
      maintenance: { rows: maintenance, total: totalMaintenance.toFixed(2) },
      papers: { rows: papers, total: totalPapers.toFixed(2) },
      rentBills: { rows: rentBills, total: totalRentBills.toFixed(2) },
      operatingPay: { rows: operatingPay, total: totalOperatingPay.toFixed(2) },
      salaries: { rows: salaries, total: totalSalaries.toFixed(2) },
      loans: { rows: loans, total: totalLoans.toFixed(2) },
      grandTotals: {
        allSale: grandTotalSale.toFixed(2),
        allExpenses: grandTotalExpenses.toFixed(2),
        netProfit: (grandTotalSale - grandTotalExpenses).toFixed(2),
      },
      particularCarSheet,
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}
