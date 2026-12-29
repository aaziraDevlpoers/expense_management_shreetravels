import type { Request, Response } from "express";
import type { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma";
import { handleApiError, requireAuth } from "../middleware/auth";
import { createOfficeExpenseSchema, updateOfficeExpenseSchema } from "../validators/schemas";
import { writeAuditLog } from "../services/audit.service";
import { toDecimal } from "../services/ledger.service";

async function generateNextOfficeExpenseCode(): Promise<string> {
  const latest = await prisma.officeExpense.findFirst({
    orderBy: { entryCode: "desc" },
    select: { entryCode: true },
  });
  let nextNum = 1;
  if (latest?.entryCode) {
    const match = latest.entryCode.match(/(\d+)$/);
    if (match) nextNum = Number(match[1]) + 1;
  }
  return `OFF-${String(nextNum).padStart(5, "0")}`;
}

export async function listOfficeExpenses(req: Request, res: Response) {
  try {
    await requireAuth(req, ["ADMIN", "BPO"]);

    const category = req.query.category as string | undefined;
    const vehicleId = req.query.vehicleId as string | undefined;
    const month = (req.query.month as string | undefined)?.trim();
    const search = (req.query.search as string | undefined)?.trim();

    const where: Record<string, unknown> = {};
    if (category && category !== "ALL") where.category = category;
    if (vehicleId) where.vehicleId = vehicleId;
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [y, m] = month.split("-").map(Number);
      where.date = {
        gte: new Date(Date.UTC(y, m - 1, 1)),
        lte: new Date(Date.UTC(y, m, 0)),
      };
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { details: { contains: search, mode: "insensitive" } },
        { entryCode: { contains: search, mode: "insensitive" } },
      ];
    }

    const expenses = await prisma.officeExpense.findMany({
      where,
      include: {
        vehicle: { select: { id: true, registrationNumber: true, vehicleType: true } },
        createdBy: { select: { name: true } },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 300,
    });

    const totalAmount = expenses.reduce((sum, e) => sum + Number(e.amount.toString()), 0);

    return res.json({
      expenses: expenses.map((e) => ({
        id: e.id,
        entryCode: e.entryCode,
        category: e.category,
        date: e.date.toISOString().slice(0, 10),
        vehicleId: e.vehicleId,
        vehicle: e.vehicle,
        title: e.title,
        details: e.details || "",
        paymentMode: e.paymentMode || "",
        amount: e.amount.toString(),
        extraData: e.extraData,
        createdBy: e.createdBy,
      })),
      totalAmount: totalAmount.toFixed(2),
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function createOfficeExpense(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN", "BPO"]);
    const parsed = createOfficeExpenseSchema.parse(req.body);
    if (parsed.vehicleId) {
      const vehicle = await prisma.vehicle.findUnique({ where: { id: parsed.vehicleId } });
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
    }
    const amount = toDecimal(parsed.amount);
    const entryCode = await generateNextOfficeExpenseCode();

    const created = await prisma.$transaction(async (tx) => {
      const record = await tx.officeExpense.create({
        data: {
          entryCode,
          category: parsed.category,
          date: new Date(`${parsed.date}T00:00:00.000Z`),
          vehicleId: parsed.vehicleId || null,
          title: parsed.title,
          details: parsed.details?.trim() || null,
          paymentMode: parsed.paymentMode?.trim() || null,
          amount: amount.toFixed(2),
          extraData: (parsed.extraData ?? undefined) as Prisma.InputJsonValue | undefined,
          createdById: ctx.user.id,
          updatedById: ctx.user.id,
        },
      });

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "CREATE",
        entityType: "OfficeExpense",
        entityId: record.id,
        updatedValues: {
          entryCode: record.entryCode,
          category: record.category,
          title: record.title,
          amount: amount.toFixed(2),
        },
      });

      return record;
    });

    return res.status(201).json({
      expense: {
        ...created,
        date: created.date.toISOString().slice(0, 10),
      },
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function updateOfficeExpense(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN", "BPO"]);
    const id = String(req.params.id);
    const parsed = updateOfficeExpenseSchema.parse(req.body);

    const existing = await prisma.officeExpense.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: "Office expense not found" });
    }

    if (parsed.vehicleId) {
      const vehicle = await prisma.vehicle.findUnique({ where: { id: parsed.vehicleId } });
      if (!vehicle) {
        return res.status(404).json({ error: "Vehicle not found" });
      }
    }

    const amount = toDecimal(parsed.amount ?? existing.amount.toString());

    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.officeExpense.update({
        where: { id },
        data: {
          category: parsed.category ?? existing.category,
          date: parsed.date ? new Date(`${parsed.date}T00:00:00.000Z`) : existing.date,
          vehicleId: parsed.vehicleId !== undefined ? parsed.vehicleId || null : existing.vehicleId,
          title: parsed.title ?? existing.title,
          details: parsed.details !== undefined ? parsed.details?.trim() || null : existing.details,
          paymentMode:
            parsed.paymentMode !== undefined
              ? parsed.paymentMode?.trim() || null
              : existing.paymentMode,
          amount: amount.toFixed(2),
          extraData:
            parsed.extraData !== undefined
              ? ((parsed.extraData ?? null) as Prisma.InputJsonValue)
              : (existing.extraData as Prisma.InputJsonValue | undefined),
          updatedById: ctx.user.id,
        },
      });

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "UPDATE",
        entityType: "OfficeExpense",
        entityId: record.id,
        previousValues: { title: existing.title, amount: existing.amount.toString() },
        updatedValues: { title: record.title, amount: amount.toFixed(2) },
      });

      return record;
    });

    return res.json({
      expense: {
        ...updated,
        date: updated.date.toISOString().slice(0, 10),
      },
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function deleteOfficeExpense(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const id = String(req.params.id);

    const existing = await prisma.officeExpense.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: "Office expense not found" });
    }

    await prisma.$transaction(async (tx) => {
      await tx.officeExpense.delete({ where: { id } });

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "REVERSE",
        entityType: "OfficeExpense",
        entityId: id,
        previousValues: {
          entryCode: existing.entryCode,
          category: existing.category,
          title: existing.title,
          amount: existing.amount.toString(),
        },
        reason: "Office expense deleted",
      });
    });

    return res.json({ success: true });
  } catch (error) {
    return handleApiError(res, error);
  }
}
