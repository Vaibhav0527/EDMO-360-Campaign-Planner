import { requireMarketingPageAccess } from "@/lib/auth/session";
import { listAuditLogs } from "@/lib/repositories/audit.repository";
import {
  ActivityTable,
  type SerializedAuditLog,
} from "@/components/activity/ActivityTable";

export default async function ActivityLogPage() {
  await requireMarketingPageAccess();
  const logs = await listAuditLogs();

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

      <ActivityTable logs={serialized} />
    </div>
  );
}
