import type { AuditAction, Prisma, UserRole } from "@prisma/client";
import { prisma } from "../config/prisma";

export interface AuditLogInput {
  userId: string;
  userName: string;
  userRole: UserRole;
  action: AuditAction;
  entityType: string;
  entityId: string;
  tripEntryId?: string | null;
  previousValues?: Prisma.InputJsonValue | null;
  updatedValues?: Prisma.InputJsonValue | null;
  reason?: string | null;
}

export async function writeAuditLog(
  db: Prisma.TransactionClient | typeof prisma,
  input: AuditLogInput
) {
  return db.auditLog.create({
    data: {
      userId: input.userId,
      userName: input.userName,
      userRole: input.userRole,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      tripEntryId: input.tripEntryId ?? null,
      previousValues: input.previousValues ?? undefined,
      updatedValues: input.updatedValues ?? undefined,
      reason: input.reason ?? null,
    },
  });
}
