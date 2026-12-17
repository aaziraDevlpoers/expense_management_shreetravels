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
          daPay: true,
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
        totalDaPay: toDecimal(entrySums._sum.daPay?.toString()).toFixed(2),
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
        daPay: e.daPay.toString(),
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
            daPay: true,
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
