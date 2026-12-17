import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { handleApiError, hashPassword, requireAuth, verifyPassword } from "../middleware/auth";
import { createUserSchema, updateUserSchema } from "../validators/schemas";
import { writeAuditLog } from "../services/audit.service";

export async function listUsers(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN", "BPO"]);
    const now = new Date();

    const users = await prisma.user.findMany({
      orderBy: [{ role: "asc" }, { name: "asc" }],
      select: {
        id: true,
        username: true,
        email: ctx.user.role === "ADMIN",
        name: true,
        role: true,
        isActive: true,
        createdAt: true,
        sessions:
          ctx.user.role === "ADMIN"
            ? {
                where: { revokedAt: null, expiresAt: { gt: now } },
                select: { id: true, createdAt: true, expiresAt: true, ipAddress: true },
              }
            : false,
      },
    });

    return res.json({ users });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function createUser(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const parsed = createUserSchema.parse(req.body);

    const existing = await prisma.user.findUnique({
      where: { username: parsed.username },
      select: { id: true },
    });
    if (existing) {
      return res.status(409).json({ error: "Username already exists" });
    }

    if (parsed.email) {
      const emailExists = await prisma.user.findUnique({
        where: { email: parsed.email },
        select: { id: true },
      });
      if (emailExists) {
        return res.status(409).json({ error: "Email already exists" });
      }
    }

    const passwordHash = await hashPassword(parsed.password);
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: parsed.username,
          email: parsed.email || null,
          name: parsed.name,
          passwordHash,
          role: parsed.role,
          isActive: true,
        },
        select: {
          id: true,
          username: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "USER_CREATE",
        entityType: "User",
        entityId: user.id,
        updatedValues: {
          username: user.username,
          name: user.name,
          role: user.role,
        },
      });

      return user;
    });

    return res.status(201).json({ user: created });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function updateUser(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const id = String(req.params.id);
    const parsed = updateUserSchema.parse(req.body);

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: "User not found" });
    }

    if (id === ctx.user.id && parsed.isActive === false) {
      return res
        .status(400)
        .json({ error: "You cannot deactivate your own Admin account" });
    }

    const data: Record<string, unknown> = {};
    if (parsed.name !== undefined) data.name = parsed.name;
    if (parsed.email !== undefined) data.email = parsed.email || null;
    if (parsed.role !== undefined) data.role = parsed.role;
    if (parsed.isActive !== undefined) data.isActive = parsed.isActive;
    if (parsed.password) {
      if (!parsed.adminPassword) {
        return res.status(400).json({
          error: "Admin password verification is required to change a user's password",
        });
      }
      const adminUser = await prisma.user.findUnique({ where: { id: ctx.user.id } });
      if (!adminUser) {
        return res.status(401).json({ error: "Admin account not found" });
      }
      const adminValid = await verifyPassword(parsed.adminPassword, adminUser.passwordHash);
      if (!adminValid) {
        return res.status(401).json({ error: "Invalid Admin password" });
      }
      data.passwordHash = await hashPassword(parsed.password);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data,
        select: {
          id: true,
          username: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          updatedAt: true,
        },
      });

      if (parsed.isActive === false || parsed.password) {
        await tx.session.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "USER_UPDATE",
        entityType: "User",
        entityId: user.id,
        ...(parsed.password ? { reason: "Admin verified credentials and updated user password" } : {}),
        previousValues: {
          name: existing.name,
          email: existing.email,
          role: existing.role,
          isActive: existing.isActive,
        },
        updatedValues: {
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
          passwordReset: Boolean(parsed.password),
        },
      });

      return user;
    });

    return res.json({ user: updated });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function revokeUserSession(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const id = String(req.params.id);

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true, name: true },
    });
    if (!target) {
      return res.status(404).json({ error: "User not found" });
    }

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.session.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "SESSION_REVOKE",
        entityType: "User",
        entityId: target.id,
        updatedValues: { revokedCount: updated.count },
        reason: "Admin manually revoked active session",
      });

      return updated.count;
    });

    return res.json({ revokedCount: result });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function deleteUser(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const id = String(req.params.id);

    if (id === ctx.user.id) {
      return res.status(400).json({ error: "You cannot delete your own Admin account" });
    }

    const existing = await prisma.user.findUnique({
      where: { id },
      include: {
        _count: { select: { createdEntries: true, updatedEntries: true, auditLogs: true } },
      },
    });
    if (!existing) {
      return res.status(404).json({ error: "User not found" });
    }
    if (
      existing._count.createdEntries > 0 ||
      existing._count.updatedEntries > 0 ||
      existing._count.auditLogs > 0
    ) {
      return res.status(409).json({
        error:
          "Cannot delete staff account with existing trip entries or audit history. Deactivate the account instead.",
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.delete({ where: { id } });
      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "USER_UPDATE",
        entityType: "User",
        entityId: id,
        previousValues: {
          username: existing.username,
          name: existing.name,
          role: existing.role,
        },
        reason: "Staff account deleted by Admin",
      });
    });

    return res.json({ success: true });
  } catch (error) {
    return handleApiError(res, error);
  }
}
