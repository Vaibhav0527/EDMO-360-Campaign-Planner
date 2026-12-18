import { requireMarketingPageAccess } from "@/lib/auth/session";
import { auditActions, listAuditLogs } from "@/lib/repositories/audit.repository";
import {
  ActivityTable,
  type SerializedAuditLog,
} from "@/components/activity/ActivityTable";

export default async function ActivityLogPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireMarketingPageAccess();
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  const [{ logs, filters, hasNext }, actions] = await Promise.all([
    listAuditLogs(params), auditActions(),
  ]);

  const serialized: SerializedAuditLog[] = logs.map((log) => ({
    id: log.id,
    userEmail: log.userEmail,
    userRole: log.userRole,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    details: JSON.stringify(log.details),
    createdAt: log.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-[#17221E]">
          Activity Log
        </h1>
        <p className="mt-0.5 text-xs text-[#68736E]">
          Immutable audit trail of sign-ins, approvals, edits, and launches.
        </p>
      </div>

      <ActivityTable key={params.toString()} logs={serialized} filters={filters}
        hasNext={hasNext} availableActions={actions} />
    </div>
  );
}
