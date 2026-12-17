import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
} from "../validators/schemas";
import {
  checkLoginRateLimit,
  clearSessionCookie,
  createSingleActiveSession,
  generateSessionToken,
  getClientInfo,
  getSessionFromRequest,
  handleApiError,
  hashPassword,
  hashSessionToken,
  recordLoginAttempt,
  requireAuth,
  setSessionCookie,
  verifyPassword,
} from "../middleware/auth";
import { writeAuditLog } from "../services/audit.service";

export async function login(req: Request, res: Response) {
  try {
    const parsed = loginSchema.parse(req.body);
    const { ipAddress, userAgent } = getClientInfo(req);

    await checkLoginRateLimit(parsed.username, ipAddress);

    const user = await prisma.user.findUnique({
      where: { username: parsed.username },
    });

    if (!user || !user.isActive) {
      await recordLoginAttempt(parsed.username, ipAddress, false);
      return res.status(401).json({ error: "Invalid username or password" });
    }

    const passwordValid = await verifyPassword(parsed.password, user.passwordHash);
    if (!passwordValid) {
      await recordLoginAttempt(parsed.username, ipAddress, false);
      return res.status(401).json({ error: "Invalid username or password" });
    }

    const { token, expiresAt, sessionId, revokedPreviousCount } =
      await createSingleActiveSession(user.id, ipAddress, userAgent);

    await recordLoginAttempt(parsed.username, ipAddress, true);
    await writeAuditLog(prisma, {
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      action: "LOGIN",
      entityType: "Session",
      entityId: sessionId,
      updatedValues: { ipAddress, revokedPreviousCount },
      reason:
        revokedPreviousCount > 0
          ? "New login automatically logged out previous active device"
          : undefined,
    });

    setSessionCookie(res, token, expiresAt);
    return res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function logout(req: Request, res: Response) {
  try {
    const ctx = await getSessionFromRequest(req);
    if (ctx) {
      await prisma.session.update({
        where: { id: ctx.session.id },
        data: { revokedAt: new Date() },
      });

      await writeAuditLog(prisma, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "LOGOUT",
        entityType: "Session",
        entityId: ctx.session.id,
      });
    }

    clearSessionCookie(res);
    return res.json({ success: true });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function me(req: Request, res: Response) {
  try {
    const ctx = await getSessionFromRequest(req);
    if (!ctx) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    return res.json({
      user: ctx.user,
      session: {
        id: ctx.session.id,
        expiresAt: ctx.session.expiresAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function changePassword(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const parsed = changePasswordSchema.parse(req.body);

    const user = await prisma.user.findUnique({ where: { id: ctx.user.id } });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const valid = await verifyPassword(parsed.currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(400).json({ error: "Current password is incorrect" });
    }

    const newHash = await hashPassword(parsed.newPassword);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: newHash },
      });

      await writeAuditLog(tx, {
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        action: "USER_UPDATE",
        entityType: "User",
        entityId: user.id,
        reason: "User changed own password",
      });
    });

    return res.json({ success: true, message: "Password updated successfully." });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function forgotPassword(req: Request, res: Response) {
  try {
    const parsed = forgotPasswordSchema.parse(req.body);
    const identifier = parsed.identifier.trim();

    const user = await prisma.user.findFirst({
      where: {
        isActive: true,
        OR: [
          { username: { equals: identifier, mode: "insensitive" } },
          { email: { equals: identifier, mode: "insensitive" } },
        ],
      },
    });

    let devResetToken: string | undefined;
    if (user) {
      if (user.role !== "ADMIN") {
        return res.status(403).json({
          error: "Only Admin can change employee passwords. Contact your Administrator.",
        });
      }
      const rawToken = generateSessionToken();
      const tokenHash = hashSessionToken(rawToken);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      await prisma.$transaction(async (tx) => {
        await tx.passwordResetToken.create({
          data: {
            tokenHash,
            userId: user.id,
            expiresAt,
          },
        });

        await writeAuditLog(tx, {
          userId: user.id,
          userName: user.name,
          userRole: user.role,
          action: "USER_UPDATE",
          entityType: "User",
          entityId: user.id,
          reason: "Password reset requested via Forgot Password",
        });
      });

      if (process.env.NODE_ENV !== "production") {
        devResetToken = rawToken;
      }
    }

    return res.json({
      success: true,
      message:
        "If an active account matches that username or email, a password reset request has been created. Contact your Admin or enter your reset token.",
      ...(devResetToken ? { devResetToken } : {}),
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function resetPassword(req: Request, res: Response) {
  try {
    const parsed = resetPasswordSchema.parse(req.body);
    const tokenHash = hashSessionToken(parsed.token);
    const now = new Date();

    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!record || record.usedAt !== null || record.expiresAt <= now || !record.user.isActive) {
      return res.status(400).json({ error: "Invalid or expired reset token" });
    }

    if (record.user.role !== "ADMIN") {
      return res.status(403).json({
        error: "Only Admin can change employee passwords. Contact your Administrator.",
      });
    }

    const newHash = await hashPassword(parsed.newPassword);
    await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: now },
      });

      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash: newHash },
      });

      await tx.session.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: now },
      });

      await writeAuditLog(tx, {
        userId: record.userId,
        userName: record.user.name,
        userRole: record.user.role,
        action: "USER_UPDATE",
        entityType: "User",
        entityId: record.userId,
        reason: "Password reset completed using reset token",
      });
    });

    return res.json({ success: true, message: "Password has been reset. You can now sign in." });
  } catch (error) {
    return handleApiError(res, error);
  }
}
