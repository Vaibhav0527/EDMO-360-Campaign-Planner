import { AuditLog, Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface CreateAuditLogInput {
  briefId?: string | null;
  userId: string;
  userEmail: string;
  userRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  details?: Prisma.InputJsonValue;
}

export async function recordAuditLog(
  input: CreateAuditLogInput,
  tx: Prisma.TransactionClient = prisma,
): Promise<AuditLog> {
  return tx.auditLog.create({
    data: {
      briefId: input.briefId ?? null,
      userId: input.userId,
      userEmail: input.userEmail,
      userRole: input.userRole,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      details: input.details ?? {},
    },
  });
}

export async function listAuditLogs(briefId?: string): Promise<AuditLog[]> {
  return prisma.auditLog.findMany({
    where: briefId ? { briefId } : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}
