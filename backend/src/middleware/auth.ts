import crypto from "crypto";
import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import type { UserRole } from "@prisma/client";
import { prisma } from "../config/prisma";

export const SESSION_COOKIE_NAME = "dh_session";
const BCRYPT_ROUNDS = 12;

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === "production" && (!secret || secret.length < 32)) {
    throw new Error("SESSION_SECRET must be at least 32 characters in production");
  }
  return secret || "dev-only-change-me-in-production-64-chars-secret";
}

export function getSessionTtlHours(): number {
  const raw = Number(process.env.SESSION_TTL_HOURS || "12");
  return Number.isFinite(raw) && raw > 0 ? raw : 12;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashSessionToken(token: string): string {
  return crypto.createHmac("sha256", getSessionSecret()).update(token).digest("hex");
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export class ActiveSessionExistsError extends Error {
  constructor() {
    super(
      "This account already has an active session on another device or browser. Please log out there first or contact an Admin."
    );
    this.name = "ActiveSessionExistsError";
  }
}

export function getClientInfo(req: Request): { ipAddress: string; userAgent: string } {
  const ipAddress = req.ip || req.socket.remoteAddress || "unknown";
  const userAgent = req.headers["user-agent"] || "unknown";
  return { ipAddress, userAgent };
}

export async function checkLoginRateLimit(identifier: string, ipAddress: string): Promise<void> {
  const maxAttempts = Number(process.env.LOGIN_MAX_ATTEMPTS || "5");
  const windowMinutes = Number(process.env.LOGIN_WINDOW_MINUTES || "15");
  const windowStart = new Date(Date.now() - windowMinutes * 60 * 1000);
  const normalizedId = identifier.toLowerCase();

  const [ipFailedCount, accountFailedCount] = await Promise.all([
    prisma.loginAttempt.count({
      where: {
        identifier: normalizedId,
        ipAddress,
        success: false,
        createdAt: { gte: windowStart },
      },
    }),
    prisma.loginAttempt.count({
      where: {
        identifier: normalizedId,
        success: false,
        createdAt: { gte: windowStart },
      },
    }),
  ]);

  if (ipFailedCount >= maxAttempts || accountFailedCount >= maxAttempts * 2) {
    throw new AuthError(
      `Too many failed login attempts. Please try again after ${windowMinutes} minutes.`,
      429
    );
  }
}

export async function recordLoginAttempt(
  identifier: string,
  ipAddress: string,
  success: boolean
): Promise<void> {
  await prisma.loginAttempt.create({
    data: {
      identifier: identifier.toLowerCase(),
      ipAddress,
      success,
    },
  });
}

export async function createSingleActiveSession(
  userId: string,
  ipAddress: string,
  userAgent: string
): Promise<{ token: string; expiresAt: Date; sessionId: string; revokedPreviousCount: number }> {
  const ttlHours = getSessionTtlHours();
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const now = new Date();

  const { session, revokedPreviousCount } = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;

    const revoked = await tx.session.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });

    const created = await tx.session.create({
      data: {
        tokenHash,
        userId,
        expiresAt,
        ipAddress,
        userAgent,
      },
    });

    return { session: created, revokedPreviousCount: revoked.count };
  });

  return { token, expiresAt, sessionId: session.id, revokedPreviousCount };
}

export function setSessionCookie(res: Response, token: string, expiresAt: Date): void {
  const isCrossSite = process.env.COOKIE_SAME_SITE === "none";
  const isSecure =
    isCrossSite ||
    process.env.COOKIE_SECURE === "true" ||
    (process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false");

  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: isCrossSite ? "none" : "lax",
    secure: isSecure,
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: Response): void {
  const isCrossSite = process.env.COOKIE_SAME_SITE === "none";
  const isSecure =
    isCrossSite ||
    process.env.COOKIE_SECURE === "true" ||
    (process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false");

  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: isCrossSite ? "none" : "lax",
    secure: isSecure,
    path: "/",
  });
}

export interface AuthenticatedContext {
  user: {
    id: string;
    username: string;
    email: string | null;
    name: string;
    role: UserRole;
    isActive: boolean;
  };
  session: {
    id: string;
    expiresAt: Date;
  };
}

export async function getSessionFromRequest(req: Request): Promise<AuthenticatedContext | null> {
  const token = req.cookies?.[SESSION_COOKIE_NAME];
  if (!token) return null;

  const tokenHash = hashSessionToken(token);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
        },
      },
    },
  });

  if (!session) return null;
  if (session.revokedAt !== null) return null;
  if (session.expiresAt <= new Date()) return null;
  if (!session.user.isActive) return null;

  return {
    user: session.user,
    session: {
      id: session.id,
      expiresAt: session.expiresAt,
    },
  };
}

export async function requireAuth(
  req: Request,
  allowedRoles?: UserRole[]
): Promise<AuthenticatedContext> {
  const ctx = await getSessionFromRequest(req);
  if (!ctx) {
    throw new AuthError("Authentication required", 401);
  }
  if (allowedRoles && !allowedRoles.includes(ctx.user.role)) {
    throw new AuthError("Forbidden: insufficient permissions", 403);
  }
  return ctx;
}

export function handleApiError(res: Response, error: unknown): Response {
  if (error instanceof AuthError) {
    return res.status(error.status).json({ error: error.message });
  }
  if (error instanceof ActiveSessionExistsError) {
    return res.status(409).json({ error: error.message });
  }
  if (error instanceof Error && error.name === "ZodError") {
    return res.status(400).json({ error: "Validation failed", details: error });
  }
  console.error("API Error:", error);
  return res.status(500).json({ error: "Internal server error" });
}
