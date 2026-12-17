import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { handleApiError, requireAuth } from "../middleware/auth";
import { createDriverSchema, updateDriverSchema } from "../validators/schemas";
import { generateNextDriverCode } from "../services/code-gen.service";
import { writeAuditLog } from "../services/audit.service";
import {
  calculateNetClosingBalance,
  recalculateDriverLedger,
  toDecimal,
} from "../services/ledger.service";

export async function listDrivers(req: Request, res: Response) {
  try {
    await requireAuth(req, ["ADMIN", "BPO"]);
    const status = req.query.status as string | undefined;
    const search = (req.query.search as string | undefined)?.trim();

    const where: Record<string, unknown> = {};
    if (status === "ACTIVE" || status === "INACTIVE") {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { driverCode: { contains: search, mode: "insensitive" } },
        { contactNumber: { contains: search, mode: "insensitive" } },
      ];
    }

    const drivers = await prisma.driver.findMany({
      where,
      orderBy: { name: "asc" },
    });

    const aggregates = await prisma.tripEntry.groupBy({
      by: ["driverId"],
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
      },
    });

    const aggMap = new Map(aggregates.map((a) => [a.driverId, a]));

    const enriched = drivers.map((d) => {
      const agg = aggMap.get(d.id);
      const totals = {
        offAdv: toDecimal(agg?._sum.offAdv?.toString()),
        custAdv: toDecimal(agg?._sum.custAdv?.toString()),
        daPay: toDecimal(agg?._sum.daPay?.toString()),
        fuel: toDecimal(agg?._sum.fuel?.toString()),
        tollParking: toDecimal(agg?._sum.tollParking?.toString()),
        other: toDecimal(agg?._sum.other?.toString()),
        da: toDecimal(agg?._sum.da?.toString()),
        cashJama: toDecimal(agg?._sum.cashJama?.toString()),
      };
      const netBalance = calculateNetClosingBalance(d.openingBalance.toString(), totals);

      return {
        ...d,
        openingBalance: d.openingBalance.toString(),
        tripCount: agg?._count.id ?? 0,
        totals: {
          offAdv: totals.offAdv.toFixed(2),
          custAdv: totals.custAdv.toFixed(2),
          daPay: totals.daPay.toFixed(2),
          fuel: totals.fuel.toFixed(2),
          tollParking: totals.tollParking.toFixed(2),
          other: totals.other.toFixed(2),
          da: totals.da.toFixed(2),
          cashJama: totals.cashJama.toFixed(2),
        },
        netBalance: netBalance.toFixed(2),
      };
    });

    return res.json({ drivers: enriched });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function createDriver(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const parsed = createDriverSchema.parse(req.body);
    const normalizedName = parsed.name.trim().replace(/\s+/g, " ");

    const existing = await prisma.driver.findFirst({
      where: { name: { equals: normalizedName, mode: "insensitive" } },
      select: { id: true },
    });
    if (existing) {
      return res.status(409).json({ error: "A driver with this name already exists" });
    }

    const created = await prisma.$transaction(async (tx) => {
      const driverCode = parsed.driverCode || (await generateNextDriverCode(tx));
      const driver = await tx.driver.create({
        data: {
          driverCode,
          name: normalizedName,
          contactNumber: parsed.contactNumber,
          address: parsed.address || null,
          joiningDate: new Date(parsed.joiningDate),
          openingBalance: toDecimal(parsed.openingBalance).toFixed(2),
          status: parsed.status,
          remarks: parsed.remarks || null,
        },
      });

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "DRIVER_CREATE",
        entityType: "Driver",
        entityId: driver.id,
        updatedValues: {
          driverCode: driver.driverCode,
          name: driver.name,
          openingBalance: driver.openingBalance.toString(),
          status: driver.status,
        },
      });

      return driver;
    });

    return res.status(201).json({
      driver: { ...created, openingBalance: created.openingBalance.toString() },
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function getDriverLedger(req: Request, res: Response) {
  try {
    await requireAuth(req, ["ADMIN", "BPO"]);
    const id = String(req.params.id);

    const search = (req.query.search as string | undefined)?.trim();
    const fromDate = req.query.fromDate as string | undefined;
    const toDate = req.query.toDate as string | undefined;
    const vehicleId = req.query.vehicleId as string | undefined;
    const sortDir = req.query.sortDir === "desc" ? "desc" : "asc";
    const page = Math.max(1, Number(req.query.page || "1"));
    const pageSize = Math.min(200, Math.max(10, Number(req.query.pageSize || "50")));

    const driver = await prisma.driver.findUnique({ where: { id } });
    if (!driver) {
      return res.status(404).json({ error: "Driver not found" });
    }

    const entryWhere: Record<string, unknown> = { driverId: id };
    if (vehicleId) entryWhere.vehicleId = vehicleId;
    if (fromDate || toDate) {
      entryWhere.date = {
        ...(fromDate ? { gte: new Date(fromDate) } : {}),
        ...(toDate ? { lte: new Date(toDate) } : {}),
      };
    }
    if (search) {
      entryWhere.OR = [
        { tripDetails: { contains: search, mode: "insensitive" } },
        { remark: { contains: search, mode: "insensitive" } },
        { entryCode: { contains: search, mode: "insensitive" } },
        { vehicle: { registrationNumber: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [totalEntries, entries, allAgg] = await Promise.all([
      prisma.tripEntry.count({ where: entryWhere }),
      prisma.tripEntry.findMany({
        where: entryWhere,
        include: {
          vehicle: { select: { id: true, registrationNumber: true, vehicleType: true } },
          createdBy: { select: { id: true, name: true, username: true } },
          updatedBy: { select: { id: true, name: true, username: true } },
        },
        orderBy: [{ date: sortDir }, { createdAt: sortDir }, { id: sortDir }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.tripEntry.aggregate({
        where: { driverId: id },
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
        },
      }),
    ]);

    const totals = {
      offAdv: toDecimal(allAgg._sum.offAdv?.toString()),
      custAdv: toDecimal(allAgg._sum.custAdv?.toString()),
      daPay: toDecimal(allAgg._sum.daPay?.toString()),
      fuel: toDecimal(allAgg._sum.fuel?.toString()),
      tollParking: toDecimal(allAgg._sum.tollParking?.toString()),
      other: toDecimal(allAgg._sum.other?.toString()),
      da: toDecimal(allAgg._sum.da?.toString()),
      cashJama: toDecimal(allAgg._sum.cashJama?.toString()),
    };

    const totalAdvances = totals.offAdv.plus(totals.custAdv);
    const totalExpensesAndCash = totals.daPay
      .plus(totals.fuel)
      .plus(totals.tollParking)
      .plus(totals.other)
      .plus(totals.da)
      .plus(totals.cashJama);
    const netClosingBalance = calculateNetClosingBalance(
      driver.openingBalance.toString(),
      totals
    );

    const lastVehicleEntry = await prisma.tripEntry.findFirst({
      where: { driverId: id },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: { vehicle: { select: { id: true, registrationNumber: true, vehicleType: true } } },
    });

    return res.json({
      driver: {
        ...driver,
        openingBalance: driver.openingBalance.toString(),
        latestVehicle: lastVehicleEntry?.vehicle ?? null,
      },
      summary: {
        openingBalance: toDecimal(driver.openingBalance.toString()).toFixed(2),
        totalOfficeAdvances: totals.offAdv.toFixed(2),
        totalCustomerAdvances: totals.custAdv.toFixed(2),
        totalAdvances: totalAdvances.toFixed(2),
        totalDaPay: totals.daPay.toFixed(2),
        totalFuel: totals.fuel.toFixed(2),
        totalTollParking: totals.tollParking.toFixed(2),
        totalOther: totals.other.toFixed(2),
        totalDa: totals.da.toFixed(2),
        totalCashJama: totals.cashJama.toFixed(2),
        totalExpensesAndCash: totalExpensesAndCash.toFixed(2),
        netClosingBalance: netClosingBalance.toFixed(2),
        totalTrips: allAgg._count.id,
      },
      ledger: {
        entries: entries.map((e) => ({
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
        pagination: {
          page,
          pageSize,
          total: totalEntries,
          totalPages: Math.max(1, Math.ceil(totalEntries / pageSize)),
        },
      },
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function updateDriver(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const id = String(req.params.id);
    const parsed = updateDriverSchema.parse(req.body);

    const existing = await prisma.driver.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: "Driver not found" });
    }

    const openingBalanceChanged =
      parsed.openingBalance !== undefined &&
      !toDecimal(parsed.openingBalance).equals(toDecimal(existing.openingBalance.toString()));

    const updated = await prisma.$transaction(async (tx) => {
      const data: Record<string, unknown> = {};
      if (parsed.name !== undefined) data.name = parsed.name.trim().replace(/\s+/g, " ");
      if (parsed.contactNumber !== undefined) data.contactNumber = parsed.contactNumber;
      if (parsed.address !== undefined) data.address = parsed.address || null;
      if (parsed.joiningDate !== undefined) data.joiningDate = new Date(parsed.joiningDate);
      if (parsed.openingBalance !== undefined) {
        data.openingBalance = toDecimal(parsed.openingBalance).toFixed(2);
      }
      if (parsed.status !== undefined) data.status = parsed.status;
      if (parsed.remarks !== undefined) data.remarks = parsed.remarks || null;

      const driver = await tx.driver.update({ where: { id }, data });

      if (openingBalanceChanged) {
        await recalculateDriverLedger(tx, id);
        await writeAuditLog(tx, {
          userId: ctx.user.id,
          userName: ctx.user.name,
          userRole: ctx.user.role,
          action: "OPENING_BALANCE_UPDATE",
          entityType: "Driver",
          entityId: id,
          previousValues: { openingBalance: existing.openingBalance.toString() },
          updatedValues: { openingBalance: driver.openingBalance.toString() },
          reason: parsed.openingBalanceReason || "Opening balance updated by Admin",
        });
      } else {
        await writeAuditLog(tx, {
          userId: ctx.user.id,
          userName: ctx.user.name,
          userRole: ctx.user.role,
          action: "DRIVER_UPDATE",
          entityType: "Driver",
          entityId: id,
          previousValues: {
            name: existing.name,
            contactNumber: existing.contactNumber,
            status: existing.status,
          },
          updatedValues: {
            name: driver.name,
            contactNumber: driver.contactNumber,
            status: driver.status,
          },
        });
      }

      return driver;
    });

    return res.json({
      driver: { ...updated, openingBalance: updated.openingBalance.toString() },
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function deleteDriver(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const id = String(req.params.id);

    const existing = await prisma.driver.findUnique({
      where: { id },
      include: { _count: { select: { tripEntries: true } } },
    });
    if (!existing) {
      return res.status(404).json({ error: "Driver not found" });
    }
    if (existing._count.tripEntries > 0) {
      return res.status(409).json({
        error:
          "Cannot delete driver with existing trip entries. Deactivate the driver instead to preserve financial history.",
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.driver.delete({ where: { id } });
      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "DRIVER_UPDATE",
        entityType: "Driver",
        entityId: id,
        previousValues: {
          driverCode: existing.driverCode,
          name: existing.name,
          openingBalance: existing.openingBalance.toString(),
        },
        reason: "Driver deleted by Admin",
      });
    });

    return res.json({ success: true });
  } catch (error) {
    return handleApiError(res, error);
  }
}
