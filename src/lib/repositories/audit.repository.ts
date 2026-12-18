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

export function countAuditLogs() {
  return prisma.auditLog.count();
}

export function auditFilters(params: URLSearchParams) {
  const page = Number(params.get("page"));
  const role = params.get("role");
  return {
    page: Number.isSafeInteger(page) && page > 0 && page <= 10000000 ? page : 1,
    q: (params.get("q") ?? "").trim().slice(0, 200),
    action: params.get("action") || "ALL",
    role: role === "MARKETING" || role === "ADMISSIONS" ? role : "ALL",
    briefId: params.get("briefId") || "",
  };
}

export async function listAuditLogs(params: URLSearchParams) {
  const filters = auditFilters(params);
  const { page, q, action, role, briefId } = filters;
  const pageSize = 25;
  const clauses: Prisma.Sql[] = [Prisma.sql`TRUE`];
  if (briefId) clauses.push(Prisma.sql`"briefId" = ${briefId}`);
  if (role !== "ALL") clauses.push(Prisma.sql`"userRole"::text = ${role}`);
  if (action !== "ALL") clauses.push(Prisma.sql`"action" = ${action}`);
  // Include nested JSON details and treat wildcard characters as literal text.
  if (q) clauses.push(Prisma.sql`strpos(lower(concat_ws(' ', "action", "userEmail",
    "entityType", "entityId", "details"::text)), lower(${q})) > 0`);
  const rows = await prisma.$queryRaw<AuditLog[]>`
    SELECT * FROM "AuditLog" WHERE ${Prisma.join(clauses, " AND ")}
    ORDER BY "createdAt" DESC, "id" DESC
    LIMIT ${pageSize + 1} OFFSET ${(page - 1) * pageSize}`;
  return { logs: rows.slice(0, pageSize), filters, hasNext: rows.length > pageSize };
}

export async function auditActions() {
  const rows = await prisma.auditLog.groupBy({ by: ["action"], orderBy: { action: "asc" } });
  return rows.map(row => row.action);
}
