import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { handleApiError, requireAuth } from "../middleware/auth";
import { createVehicleSchema, updateVehicleSchema } from "../validators/schemas";
import { generateNextVehicleCode } from "../services/code-gen.service";
import { writeAuditLog } from "../services/audit.service";

export async function listVehicles(req: Request, res: Response) {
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
        { registrationNumber: { contains: search, mode: "insensitive" } },
        { vehicleCode: { contains: search, mode: "insensitive" } },
        { vehicleType: { contains: search, mode: "insensitive" } },
      ];
    }

    const vehicles = await prisma.vehicle.findMany({
      where,
      orderBy: { registrationNumber: "asc" },
      include: { _count: { select: { tripEntries: true } } },
    });

    return res.json({ vehicles });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function createVehicle(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const parsed = createVehicleSchema.parse(req.body);
    const regNo = parsed.registrationNumber.trim().toUpperCase();

    const existing = await prisma.vehicle.findFirst({
      where: { registrationNumber: { equals: regNo, mode: "insensitive" } },
      select: { id: true },
    });
    if (existing) {
      return res.status(409).json({ error: "Vehicle registration number already exists" });
    }

    const created = await prisma.$transaction(async (tx) => {
      const vehicleCode = parsed.vehicleCode || (await generateNextVehicleCode(tx));
      const vehicle = await tx.vehicle.create({
        data: {
          vehicleCode,
          registrationNumber: regNo,
          vehicleType: parsed.vehicleType,
          status: parsed.status,
          details: parsed.details || null,
        },
      });

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "VEHICLE_CREATE",
        entityType: "Vehicle",
        entityId: vehicle.id,
        updatedValues: {
          vehicleCode: vehicle.vehicleCode,
          registrationNumber: vehicle.registrationNumber,
          vehicleType: vehicle.vehicleType,
          status: vehicle.status,
        },
      });

      return vehicle;
    });

    return res.status(201).json({ vehicle: created });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function updateVehicle(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const id = String(req.params.id);
    const parsed = updateVehicleSchema.parse(req.body);

    const existing = await prisma.vehicle.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: "Vehicle not found" });
    }

    if (parsed.registrationNumber) {
      const regNo = parsed.registrationNumber.trim().toUpperCase();
      const dup = await prisma.vehicle.findFirst({
        where: {
          id: { not: id },
          registrationNumber: { equals: regNo, mode: "insensitive" },
        },
        select: { id: true },
      });
      if (dup) {
        return res
          .status(409)
          .json({ error: "Another vehicle with this registration number already exists" });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const data: Record<string, unknown> = {};
      if (parsed.registrationNumber !== undefined) {
        data.registrationNumber = parsed.registrationNumber.trim().toUpperCase();
      }
      if (parsed.vehicleType !== undefined) data.vehicleType = parsed.vehicleType;
      if (parsed.status !== undefined) data.status = parsed.status;
      if (parsed.details !== undefined) data.details = parsed.details || null;

      const vehicle = await tx.vehicle.update({ where: { id }, data });

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "VEHICLE_UPDATE",
        entityType: "Vehicle",
        entityId: id,
        previousValues: {
          registrationNumber: existing.registrationNumber,
          vehicleType: existing.vehicleType,
          status: existing.status,
        },
        updatedValues: {
          registrationNumber: vehicle.registrationNumber,
          vehicleType: vehicle.vehicleType,
          status: vehicle.status,
        },
      });

      return vehicle;
    });

    return res.json({ vehicle: updated });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function deleteVehicle(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const id = String(req.params.id);

    const existing = await prisma.vehicle.findUnique({
      where: { id },
      include: { _count: { select: { tripEntries: true } } },
    });
    if (!existing) {
      return res.status(404).json({ error: "Vehicle not found" });
    }
    if (existing._count.tripEntries > 0) {
      return res.status(409).json({
        error:
          "Cannot delete vehicle with existing trip entries. Deactivate the vehicle instead to preserve historical trip records.",
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.vehicle.delete({ where: { id } });
      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "VEHICLE_UPDATE",
        entityType: "Vehicle",
        entityId: id,
        previousValues: {
          vehicleCode: existing.vehicleCode,
          registrationNumber: existing.registrationNumber,
        },
        reason: "Vehicle deleted by Admin",
      });
    });

    return res.json({ success: true });
  } catch (error) {
    return handleApiError(res, error);
  }
}
