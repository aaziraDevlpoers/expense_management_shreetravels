import type { Request, Response } from "express";
import Decimal from "decimal.js";
import { prisma } from "../config/prisma";
import { handleApiError, requireAuth } from "../middleware/auth";
import { createCarEntrySchema, updateCarEntrySchema } from "../validators/schemas";
import { writeAuditLog } from "../services/audit.service";
import { toDecimal } from "../services/ledger.service";

function computeCarTotals(input: {
  entryType: "TRIP" | "FIXED";
  creditSale: Decimal;
  cashSale: Decimal;
  fuel: Decimal;
  toll: Decimal;
  other: Decimal;
  da: Decimal;
  fixedExpense: Decimal;
}) {
  const totalSale =
    input.entryType === "FIXED"
      ? new Decimal(0)
      : input.creditSale.plus(input.cashSale).toDecimalPlaces(2);

  const totalExpense =
    input.entryType === "FIXED"
      ? input.fixedExpense.toDecimalPlaces(2)
      : input.fuel.plus(input.toll).plus(input.other).plus(input.da).toDecimalPlaces(2);

  const tripBalance = totalSale.minus(totalExpense).toDecimalPlaces(2);
  return { totalSale, totalExpense, tripBalance };
}

async function generateNextCarEntryCode(): Promise<string> {
  const latest = await prisma.carEntry.findFirst({
    orderBy: { entryCode: "desc" },
    select: { entryCode: true },
  });
  let nextNum = 1;
  if (latest?.entryCode) {
    const match = latest.entryCode.match(/(\d+)$/);
    if (match) nextNum = Number(match[1]) + 1;
  }
  return `CAR-${String(nextNum).padStart(5, "0")}`;
}

export async function listCarEntries(req: Request, res: Response) {
  try {
    await requireAuth(req, ["ADMIN", "BPO"]);

    const vehicleId = req.query.vehicleId as string | undefined;
    const entryType = req.query.entryType as string | undefined;
    const search = (req.query.search as string | undefined)?.trim();
    const month = (req.query.month as string | undefined)?.trim();

    const where: Record<string, unknown> = {};
    if (vehicleId) where.vehicleId = vehicleId;
    if (entryType === "TRIP" || entryType === "FIXED") {
      where.entryType = entryType;
    }
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [y, m] = month.split("-").map(Number);
      const start = new Date(Date.UTC(y, m - 1, 1));
      const end = new Date(Date.UTC(y, m, 0));
      where.date = { gte: start, lte: end };
    }
    if (search) {
      where.OR = [
        { details: { contains: search, mode: "insensitive" } },
        { driverName: { contains: search, mode: "insensitive" } },
        { entryCode: { contains: search, mode: "insensitive" } },
      ];
    }

    const [entries, summaryRows] = await Promise.all([
      prisma.carEntry.findMany({
        where,
        include: {
          vehicle: { select: { id: true, registrationNumber: true, vehicleType: true } },
          createdBy: { select: { name: true } },
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 300,
      }),
      prisma.carEntry.findMany({
        where: {
          ...(vehicleId ? { vehicleId } : {}),
          ...(where.date ? { date: where.date } : {}),
        },
        select: {
          entryType: true,
          creditSale: true,
          cashSale: true,
          totalSale: true,
          fixedExpense: true,
          totalExpense: true,
        },
      }),
    ]);

    let totalCreditSale = new Decimal(0);
    let totalCashSale = new Decimal(0);
    let totalSale = new Decimal(0);
    let totalTripExpense = new Decimal(0);
    let totalFixedExpense = new Decimal(0);
    let tripCount = 0;

    for (const r of summaryRows) {
      totalCreditSale = totalCreditSale.plus(r.creditSale.toString());
      totalCashSale = totalCashSale.plus(r.cashSale.toString());
      totalSale = totalSale.plus(r.totalSale.toString());
      if (r.entryType === "FIXED") {
        totalFixedExpense = totalFixedExpense.plus(r.fixedExpense.toString());
      } else {
        tripCount += 1;
        totalTripExpense = totalTripExpense.plus(r.totalExpense.toString());
      }
    }

    const totalExpense = totalTripExpense.plus(totalFixedExpense);
    const netBalance = totalSale.minus(totalExpense);

    return res.json({
      entries: entries.map((e) => ({
        id: e.id,
        entryCode: e.entryCode,
        entryType: e.entryType,
        date: e.date.toISOString().slice(0, 10),
        vehicleId: e.vehicleId,
        vehicle: e.vehicle,
        driverName: e.driverName || "",
        startKm: e.startKm.toString(),
        details: e.details,
        creditSale: e.creditSale.toString(),
        cashSale: e.cashSale.toString(),
        totalSale: e.totalSale.toString(),
        fuel: e.fuel.toString(),
        toll: e.toll.toString(),
        other: e.other.toString(),
        da: e.da.toString(),
        fixedExpense: e.fixedExpense.toString(),
        totalExpense: e.totalExpense.toString(),
        tripBalance: e.tripBalance.toString(),
        createdBy: e.createdBy,
      })),
      summary: {
        totalCreditSale: totalCreditSale.toFixed(2),
        totalCashSale: totalCashSale.toFixed(2),
        totalSale: totalSale.toFixed(2),
        totalTripExpense: totalTripExpense.toFixed(2),
        totalFixedExpense: totalFixedExpense.toFixed(2),
        totalExpense: totalExpense.toFixed(2),
        netBalance: netBalance.toFixed(2),
        tripCount,
      },
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function createCarEntry(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN", "BPO"]);
    const parsed = createCarEntrySchema.parse(req.body);

    const vehicle = await prisma.vehicle.findUnique({ where: { id: parsed.vehicleId } });
    if (!vehicle) {
      return res.status(404).json({ error: "Vehicle not found" });
    }

    const creditSale = toDecimal(parsed.creditSale);
    const cashSale = toDecimal(parsed.cashSale);
    const startKm = toDecimal(parsed.startKm);
    const fuel = toDecimal(parsed.fuel);
    const toll = toDecimal(parsed.toll);
    const other = toDecimal(parsed.other);
    const da = toDecimal(parsed.da);
    const fixedExpense = toDecimal(parsed.fixedExpense);

    const { totalSale, totalExpense, tripBalance } = computeCarTotals({
      entryType: parsed.entryType,
      creditSale,
      cashSale,
      fuel,
      toll,
      other,
      da,
      fixedExpense,
    });

    const entryCode = await generateNextCarEntryCode();

    const created = await prisma.$transaction(async (tx) => {
      const entry = await tx.carEntry.create({
        data: {
          entryCode,
          entryType: parsed.entryType,
          date: new Date(`${parsed.date}T00:00:00.000Z`),
          vehicleId: parsed.vehicleId,
          driverName: parsed.driverName?.trim() || null,
          startKm: startKm.toFixed(2),
          details: parsed.details,
          creditSale: (parsed.entryType === "FIXED" ? new Decimal(0) : creditSale).toFixed(2),
          cashSale: (parsed.entryType === "FIXED" ? new Decimal(0) : cashSale).toFixed(2),
          totalSale: totalSale.toFixed(2),
          fuel: (parsed.entryType === "FIXED" ? new Decimal(0) : fuel).toFixed(2),
          toll: (parsed.entryType === "FIXED" ? new Decimal(0) : toll).toFixed(2),
          other: (parsed.entryType === "FIXED" ? new Decimal(0) : other).toFixed(2),
          da: (parsed.entryType === "FIXED" ? new Decimal(0) : da).toFixed(2),
          fixedExpense: (parsed.entryType === "FIXED" ? fixedExpense : new Decimal(0)).toFixed(2),
          totalExpense: totalExpense.toFixed(2),
          tripBalance: tripBalance.toFixed(2),
          createdById: ctx.user.id,
          updatedById: ctx.user.id,
        },
      });

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "CREATE",
        entityType: "CarEntry",
        entityId: entry.id,
        updatedValues: {
          entryCode: entry.entryCode,
          entryType: entry.entryType,
          date: parsed.date,
          vehicleReg: vehicle.registrationNumber,
          details: entry.details,
          totalSale: totalSale.toFixed(2),
          totalExpense: totalExpense.toFixed(2),
          tripBalance: tripBalance.toFixed(2),
        },
      });

      return entry;
    });

    return res.status(201).json({
      entry: {
        ...created,
        date: created.date.toISOString().slice(0, 10),
      },
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function updateCarEntry(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN", "BPO"]);
    const id = String(req.params.id);
    const parsed = updateCarEntrySchema.parse(req.body);

    const existing = await prisma.carEntry.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: "Car entry not found" });
    }

    if (parsed.vehicleId) {
      const targetVehicle = await prisma.vehicle.findUnique({ where: { id: parsed.vehicleId } });
      if (!targetVehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
    }

    const entryType = parsed.entryType ?? existing.entryType;
    const creditSale = toDecimal(parsed.creditSale ?? existing.creditSale.toString());
    const cashSale = toDecimal(parsed.cashSale ?? existing.cashSale.toString());
    const startKm = toDecimal(parsed.startKm ?? existing.startKm.toString());
    const fuel = toDecimal(parsed.fuel ?? existing.fuel.toString());
    const toll = toDecimal(parsed.toll ?? existing.toll.toString());
    const other = toDecimal(parsed.other ?? existing.other.toString());
    const da = toDecimal(parsed.da ?? existing.da.toString());
    const fixedExpense = toDecimal(parsed.fixedExpense ?? existing.fixedExpense.toString());

    const { totalSale, totalExpense, tripBalance } = computeCarTotals({
      entryType,
      creditSale,
      cashSale,
      fuel,
      toll,
      other,
      da,
      fixedExpense,
    });

    const updated = await prisma.$transaction(async (tx) => {
      const entry = await tx.carEntry.update({
        where: { id },
        data: {
          entryType,
          date: parsed.date ? new Date(`${parsed.date}T00:00:00.000Z`) : existing.date,
          vehicleId: parsed.vehicleId ?? existing.vehicleId,
          driverName:
            parsed.driverName !== undefined ? parsed.driverName?.trim() || null : existing.driverName,
          startKm: startKm.toFixed(2),
          details: parsed.details ?? existing.details,
          creditSale: (entryType === "FIXED" ? new Decimal(0) : creditSale).toFixed(2),
          cashSale: (entryType === "FIXED" ? new Decimal(0) : cashSale).toFixed(2),
          totalSale: totalSale.toFixed(2),
          fuel: (entryType === "FIXED" ? new Decimal(0) : fuel).toFixed(2),
          toll: (entryType === "FIXED" ? new Decimal(0) : toll).toFixed(2),
          other: (entryType === "FIXED" ? new Decimal(0) : other).toFixed(2),
          da: (entryType === "FIXED" ? new Decimal(0) : da).toFixed(2),
          fixedExpense: (entryType === "FIXED" ? fixedExpense : new Decimal(0)).toFixed(2),
          totalExpense: totalExpense.toFixed(2),
          tripBalance: tripBalance.toFixed(2),
          updatedById: ctx.user.id,
        },
      });

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "UPDATE",
        entityType: "CarEntry",
        entityId: entry.id,
        previousValues: {
          details: existing.details,
          totalSale: existing.totalSale.toString(),
          totalExpense: existing.totalExpense.toString(),
          tripBalance: existing.tripBalance.toString(),
        },
        updatedValues: {
          details: entry.details,
          totalSale: totalSale.toFixed(2),
          totalExpense: totalExpense.toFixed(2),
          tripBalance: tripBalance.toFixed(2),
        },
      });

      return entry;
    });

    return res.json({
      entry: {
        ...updated,
        date: updated.date.toISOString().slice(0, 10),
      },
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function deleteCarEntry(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const id = String(req.params.id);

    const existing = await prisma.carEntry.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: "Car entry not found" });
    }

    await prisma.$transaction(async (tx) => {
      await tx.carEntry.delete({ where: { id } });

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "REVERSE",
        entityType: "CarEntry",
        entityId: id,
        previousValues: {
          entryCode: existing.entryCode,
          details: existing.details,
          totalSale: existing.totalSale.toString(),
          totalExpense: existing.totalExpense.toString(),
        },
        reason: "Car entry deleted",
      });
    });

    return res.json({ success: true });
  } catch (error) {
    return handleApiError(res, error);
  }
}
