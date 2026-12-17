import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { handleApiError, requireAuth } from "../middleware/auth";
import {
  createTripEntrySchema,
  reverseTripEntrySchema,
  updateTripEntrySchema,
} from "../validators/schemas";
import {
  calculateTripBalance,
  recalculateDriverLedger,
  toDecimal,
} from "../services/ledger.service";
import { generateNextEntryCode } from "../services/code-gen.service";
import { writeAuditLog } from "../services/audit.service";

export async function listEntries(req: Request, res: Response) {
  try {
    await requireAuth(req, ["ADMIN", "BPO"]);

    const search = (req.query.search as string | undefined)?.trim();
    const driverId = req.query.driverId as string | undefined;
    const vehicleId = req.query.vehicleId as string | undefined;
    const createdById = req.query.createdById as string | undefined;
    const fromDate = req.query.fromDate as string | undefined;
    const toDate = req.query.toDate as string | undefined;
    const sortBy = (req.query.sortBy as string | undefined) || "date";
    const sortDir = req.query.sortDir === "asc" ? "asc" : "desc";
    const page = Math.max(1, Number(req.query.page || "1"));
    const pageSize = Math.min(200, Math.max(10, Number(req.query.pageSize || "25")));

    const where: Record<string, unknown> = {};
    if (driverId) where.driverId = driverId;
    if (vehicleId) where.vehicleId = vehicleId;
    if (createdById) where.createdById = createdById;
    if (fromDate || toDate) {
      where.date = {
        ...(fromDate ? { gte: new Date(fromDate) } : {}),
        ...(toDate ? { lte: new Date(toDate) } : {}),
      };
    }
    if (search) {
      where.OR = [
        { tripDetails: { contains: search, mode: "insensitive" } },
        { remark: { contains: search, mode: "insensitive" } },
        { entryCode: { contains: search, mode: "insensitive" } },
        { driver: { name: { contains: search, mode: "insensitive" } } },
        { vehicle: { registrationNumber: { contains: search, mode: "insensitive" } } },
      ];
    }

    const orderBy =
      sortBy === "tripBalance"
        ? [{ tripBalance: sortDir }, { date: sortDir }]
        : sortBy === "createdAt"
          ? [{ createdAt: sortDir }]
          : [{ date: sortDir }, { createdAt: sortDir }];

    const [total, entries, sums] = await Promise.all([
      prisma.tripEntry.count({ where }),
      prisma.tripEntry.findMany({
        where,
        include: {
          driver: { select: { id: true, driverCode: true, name: true } },
          vehicle: { select: { id: true, vehicleCode: true, registrationNumber: true, vehicleType: true } },
          createdBy: { select: { id: true, name: true, username: true, role: true } },
          updatedBy: { select: { id: true, name: true, username: true, role: true } },
        },
        orderBy: orderBy as never,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.tripEntry.aggregate({
        where,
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
    ]);

    return res.json({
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
      totals: {
        offAdv: toDecimal(sums._sum.offAdv?.toString()).toFixed(2),
        custAdv: toDecimal(sums._sum.custAdv?.toString()).toFixed(2),
        daPay: toDecimal(sums._sum.daPay?.toString()).toFixed(2),
        fuel: toDecimal(sums._sum.fuel?.toString()).toFixed(2),
        tollParking: toDecimal(sums._sum.tollParking?.toString()).toFixed(2),
        other: toDecimal(sums._sum.other?.toString()).toFixed(2),
        da: toDecimal(sums._sum.da?.toString()).toFixed(2),
        cashJama: toDecimal(sums._sum.cashJama?.toString()).toFixed(2),
        tripBalance: toDecimal(sums._sum.tripBalance?.toString()).toFixed(2),
      },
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

export async function createEntry(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN", "BPO"]);
    const parsed = createTripEntrySchema.parse(req.body);

    const [driver, vehicle] = await Promise.all([
      prisma.driver.findUnique({ where: { id: parsed.driverId } }),
      prisma.vehicle.findUnique({ where: { id: parsed.vehicleId } }),
    ]);

    if (!driver) {
      return res.status(404).json({ error: "Selected driver not found" });
    }
    if (driver.status !== "ACTIVE") {
      return res
        .status(400)
        .json({ error: "Cannot add new trip entry for an inactive driver" });
    }
    if (!vehicle) {
      return res.status(404).json({ error: "Selected vehicle not found" });
    }
    if (vehicle.status !== "ACTIVE") {
      return res
        .status(400)
        .json({ error: "Cannot add new trip entry for an inactive vehicle" });
    }

    const entryDate = new Date(`${parsed.date}T00:00:00.000Z`);
    const fifteenSecondsAgo = new Date(Date.now() - 15_000);
    const recentDup = await prisma.tripEntry.findFirst({
      where: {
        driverId: parsed.driverId,
        vehicleId: parsed.vehicleId,
        date: entryDate,
        tripDetails: parsed.tripDetails,
        createdById: ctx.user.id,
        offAdv: toDecimal(parsed.offAdv).toFixed(2),
        custAdv: toDecimal(parsed.custAdv).toFixed(2),
        fuel: toDecimal(parsed.fuel).toFixed(2),
        da: toDecimal(parsed.da).toFixed(2),
        cashJama: toDecimal(parsed.cashJama).toFixed(2),
        createdAt: { gte: fifteenSecondsAgo },
      },
      select: { id: true, entryCode: true },
    });

    if (recentDup) {
      return res.status(409).json({
        error: `Duplicate submission prevented (matches recent entry ${recentDup.entryCode}).`,
      });
    }

    const tripBalance = calculateTripBalance({
      offAdv: parsed.offAdv,
      custAdv: parsed.custAdv,
      daPay: parsed.daPay,
      fuel: parsed.fuel,
      tollParking: parsed.tollParking,
      other: parsed.other,
      da: parsed.da,
      cashJama: parsed.cashJama,
    });

    const created = await prisma.$transaction(async (tx) => {
      const entryCode = await generateNextEntryCode(tx);

      const entry = await tx.tripEntry.create({
        data: {
          entryCode,
          date: entryDate,
          driverId: parsed.driverId,
          vehicleId: parsed.vehicleId,
          tripDetails: parsed.tripDetails,
          offAdv: toDecimal(parsed.offAdv).toFixed(2),
          custAdv: toDecimal(parsed.custAdv).toFixed(2),
          daPay: toDecimal(parsed.daPay).toFixed(2),
          fuel: toDecimal(parsed.fuel).toFixed(2),
          tollParking: toDecimal(parsed.tollParking).toFixed(2),
          other: toDecimal(parsed.other).toFixed(2),
          da: toDecimal(parsed.da).toFixed(2),
          cashJama: toDecimal(parsed.cashJama).toFixed(2),
          tripBalance: tripBalance.toFixed(2),
          runningBalance: "0.00",
          remark: parsed.remark || null,
          createdById: ctx.user.id,
          updatedById: ctx.user.id,
        },
      });

      await recalculateDriverLedger(tx, parsed.driverId);

      const refreshed = await tx.tripEntry.findUniqueOrThrow({
        where: { id: entry.id },
        include: {
          driver: { select: { id: true, name: true, driverCode: true } },
          vehicle: { select: { id: true, registrationNumber: true } },
        },
      });

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "CREATE",
        entityType: "TripEntry",
        entityId: entry.id,
        tripEntryId: entry.id,
        updatedValues: {
          entryCode: entry.entryCode,
          date: parsed.date,
          driver: driver.name,
          vehicle: vehicle.registrationNumber,
          tripDetails: entry.tripDetails,
          offAdv: entry.offAdv.toString(),
          custAdv: entry.custAdv.toString(),
          daPay: entry.daPay.toString(),
          fuel: entry.fuel.toString(),
          tollParking: entry.tollParking.toString(),
          other: entry.other.toString(),
          da: entry.da.toString(),
          cashJama: entry.cashJama.toString(),
          tripBalance: refreshed.tripBalance.toString(),
          runningBalance: refreshed.runningBalance.toString(),
          remark: entry.remark,
        },
      });

      return refreshed;
    });

    return res.status(201).json({
      entry: {
        ...created,
        date: created.date.toISOString().slice(0, 10),
        offAdv: created.offAdv.toString(),
        custAdv: created.custAdv.toString(),
        daPay: created.daPay.toString(),
        fuel: created.fuel.toString(),
        tollParking: created.tollParking.toString(),
        other: created.other.toString(),
        da: created.da.toString(),
        cashJama: created.cashJama.toString(),
        tripBalance: created.tripBalance.toString(),
        runningBalance: created.runningBalance.toString(),
      },
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function getEntry(req: Request, res: Response) {
  try {
    await requireAuth(req, ["ADMIN", "BPO"]);
    const id = String(req.params.id);

    const entry = await prisma.tripEntry.findUnique({
      where: { id },
      include: {
        driver: { select: { id: true, name: true, driverCode: true } },
        vehicle: { select: { id: true, registrationNumber: true, vehicleType: true } },
        createdBy: { select: { id: true, name: true, username: true, role: true } },
        updatedBy: { select: { id: true, name: true, username: true, role: true } },
        auditLogs: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!entry) {
      return res.status(404).json({ error: "Trip entry not found" });
    }

    return res.json({
      entry: {
        ...entry,
        date: entry.date.toISOString().slice(0, 10),
        offAdv: entry.offAdv.toString(),
        custAdv: entry.custAdv.toString(),
        daPay: entry.daPay.toString(),
        fuel: entry.fuel.toString(),
        tollParking: entry.tollParking.toString(),
        other: entry.other.toString(),
        da: entry.da.toString(),
        cashJama: entry.cashJama.toString(),
        tripBalance: entry.tripBalance.toString(),
        runningBalance: entry.runningBalance.toString(),
      },
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function updateEntry(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN", "BPO"]);
    const id = String(req.params.id);
    const parsed = updateTripEntrySchema.parse(req.body);

    const existing = await prisma.tripEntry.findUnique({
      where: { id },
      include: {
        driver: { select: { id: true, name: true } },
        vehicle: { select: { id: true, registrationNumber: true } },
      },
    });
    if (!existing) {
      return res.status(404).json({ error: "Trip entry not found" });
    }
    if (existing.isReversed) {
      return res.status(400).json({ error: "Cannot edit a reversed entry" });
    }

    const nextAmounts = {
      offAdv: parsed.offAdv ?? existing.offAdv.toString(),
      custAdv: parsed.custAdv ?? existing.custAdv.toString(),
      daPay: parsed.daPay ?? existing.daPay.toString(),
      fuel: parsed.fuel ?? existing.fuel.toString(),
      tollParking: parsed.tollParking ?? existing.tollParking.toString(),
      other: parsed.other ?? existing.other.toString(),
      da: parsed.da ?? existing.da.toString(),
      cashJama: parsed.cashJama ?? existing.cashJama.toString(),
    };

    const nextTripBalance = calculateTripBalance(nextAmounts);
    const targetDriverId = parsed.driverId ?? existing.driverId;

    const updated = await prisma.$transaction(async (tx) => {
      const entry = await tx.tripEntry.update({
        where: { id },
        data: {
          date: parsed.date ? new Date(`${parsed.date}T00:00:00.000Z`) : existing.date,
          driverId: targetDriverId,
          vehicleId: parsed.vehicleId ?? existing.vehicleId,
          tripDetails: parsed.tripDetails ?? existing.tripDetails,
          offAdv: toDecimal(nextAmounts.offAdv).toFixed(2),
          custAdv: toDecimal(nextAmounts.custAdv).toFixed(2),
          daPay: toDecimal(nextAmounts.daPay).toFixed(2),
          fuel: toDecimal(nextAmounts.fuel).toFixed(2),
          tollParking: toDecimal(nextAmounts.tollParking).toFixed(2),
          other: toDecimal(nextAmounts.other).toFixed(2),
          da: toDecimal(nextAmounts.da).toFixed(2),
          cashJama: toDecimal(nextAmounts.cashJama).toFixed(2),
          tripBalance: nextTripBalance.toFixed(2),
          remark: parsed.remark !== undefined ? parsed.remark : existing.remark,
          updatedById: ctx.user.id,
        },
      });

      if (existing.driverId !== targetDriverId) {
        await recalculateDriverLedger(tx, existing.driverId);
      }
      await recalculateDriverLedger(tx, targetDriverId);

      const refreshed = await tx.tripEntry.findUniqueOrThrow({
        where: { id: entry.id },
        include: {
          driver: { select: { id: true, name: true, driverCode: true } },
          vehicle: { select: { id: true, registrationNumber: true } },
        },
      });

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "UPDATE",
        entityType: "TripEntry",
        entityId: id,
        tripEntryId: id,
        previousValues: {
          date: existing.date.toISOString().slice(0, 10),
          driverId: existing.driverId,
          driverName: existing.driver.name,
          vehicleId: existing.vehicleId,
          vehicleReg: existing.vehicle.registrationNumber,
          tripDetails: existing.tripDetails,
          offAdv: existing.offAdv.toString(),
          custAdv: existing.custAdv.toString(),
          daPay: existing.daPay.toString(),
          fuel: existing.fuel.toString(),
          tollParking: existing.tollParking.toString(),
          other: existing.other.toString(),
          da: existing.da.toString(),
          cashJama: existing.cashJama.toString(),
          tripBalance: existing.tripBalance.toString(),
          remark: existing.remark,
        },
        updatedValues: {
          date: refreshed.date.toISOString().slice(0, 10),
          driverId: refreshed.driverId,
          driverName: refreshed.driver.name,
          vehicleId: refreshed.vehicleId,
          vehicleReg: refreshed.vehicle.registrationNumber,
          tripDetails: refreshed.tripDetails,
          offAdv: refreshed.offAdv.toString(),
          custAdv: refreshed.custAdv.toString(),
          daPay: refreshed.daPay.toString(),
          fuel: refreshed.fuel.toString(),
          tollParking: refreshed.tollParking.toString(),
          other: refreshed.other.toString(),
          da: refreshed.da.toString(),
          cashJama: refreshed.cashJama.toString(),
          tripBalance: refreshed.tripBalance.toString(),
          runningBalance: refreshed.runningBalance.toString(),
          remark: refreshed.remark,
        },
        reason: parsed.reason,
      });

      return refreshed;
    });

    return res.json({
      entry: {
        ...updated,
        date: updated.date.toISOString().slice(0, 10),
        offAdv: updated.offAdv.toString(),
        custAdv: updated.custAdv.toString(),
        daPay: updated.daPay.toString(),
        fuel: updated.fuel.toString(),
        tollParking: updated.tollParking.toString(),
        other: updated.other.toString(),
        da: updated.da.toString(),
        cashJama: updated.cashJama.toString(),
        tripBalance: updated.tripBalance.toString(),
        runningBalance: updated.runningBalance.toString(),
      },
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function reverseEntry(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN", "BPO"]);
    const id = String(req.params.id);
    const parsed = reverseTripEntrySchema.parse(req.body);

    const original = await prisma.tripEntry.findUnique({ where: { id } });
    if (!original) {
      return res.status(404).json({ error: "Trip entry not found" });
    }
    if (original.isReversed) {
      return res.status(400).json({ error: "Entry is already reversed" });
    }

    const neg = (val: { toString(): string }) => toDecimal(val.toString()).negated();
    const revAmounts = {
      offAdv: neg(original.offAdv),
      custAdv: neg(original.custAdv),
      daPay: neg(original.daPay),
      fuel: neg(original.fuel),
      tollParking: neg(original.tollParking),
      other: neg(original.other),
      da: neg(original.da),
      cashJama: neg(original.cashJama),
    };
    const revTripBal = calculateTripBalance(revAmounts);

    const reversal = await prisma.$transaction(async (tx) => {
      await tx.tripEntry.update({
        where: { id: original.id },
        data: { isReversed: true, updatedById: ctx.user.id },
      });

      const entryCode = await generateNextEntryCode(tx);
      const revEntry = await tx.tripEntry.create({
        data: {
          entryCode,
          date: original.date,
          driverId: original.driverId,
          vehicleId: original.vehicleId,
          tripDetails: `REVERSAL (${original.entryCode}): ${original.tripDetails}`,
          offAdv: revAmounts.offAdv.toFixed(2),
          custAdv: revAmounts.custAdv.toFixed(2),
          daPay: revAmounts.daPay.toFixed(2),
          fuel: revAmounts.fuel.toFixed(2),
          tollParking: revAmounts.tollParking.toFixed(2),
          other: revAmounts.other.toFixed(2),
          da: revAmounts.da.toFixed(2),
          cashJama: revAmounts.cashJama.toFixed(2),
          tripBalance: revTripBal.toFixed(2),
          runningBalance: "0.00",
          remark: `Reversal reason: ${parsed.reason}`,
          reversedEntryId: original.id,
          createdById: ctx.user.id,
          updatedById: ctx.user.id,
        },
      });

      await recalculateDriverLedger(tx, original.driverId);

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "REVERSE",
        entityType: "TripEntry",
        entityId: original.id,
        tripEntryId: original.id,
        previousValues: {
          entryCode: original.entryCode,
          tripBalance: original.tripBalance.toString(),
        },
        updatedValues: {
          reversalEntryCode: revEntry.entryCode,
          reversalEntryId: revEntry.id,
          reversalTripBalance: revTripBal.toFixed(2),
        },
        reason: parsed.reason,
      });

      return revEntry;
    });

    return res.status(201).json({ reversal });
  } catch (error) {
    return handleApiError(res, error);
  }
}
