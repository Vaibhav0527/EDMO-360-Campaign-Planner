"use client";

import Link from "next/link";
import type { auditFilters } from "@/lib/repositories/audit.repository";
import { ClipboardList, Search } from "lucide-react";

export interface SerializedAuditLog {
  id: string;
  userEmail: string;
  userRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

interface ActivityTableProps {
  logs: SerializedAuditLog[];
  filters: ReturnType<typeof auditFilters>;
  availableActions: string[];
  hasNext: boolean;
}

export function ActivityTable({ logs, filters, availableActions, hasNext }: ActivityTableProps) {
  const { page, q, role, action, briefId } = filters;
  function pageUrl(target: number) {
    const params = new URLSearchParams({ q, role, action, briefId, page: String(target) });
    return "/activity?" + params.toString();
  }

  return (
    <div className="space-y-4">
      <form method="get" action="/activity" className="flex flex-wrap items-center gap-3">
        {briefId && <input type="hidden" name="briefId" value={briefId} />}
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#68736E]" />
          <input
            type="search"
            aria-label="Filter activity log"
            name="q" defaultValue={q} maxLength={200}
            placeholder="Filter by action, user, or entity..."
            className="w-full rounded-md border border-[#E0E5E2] bg-white py-1.5 pr-3 pl-8 text-xs text-[#17221E] placeholder:text-[#9CA3AF] focus:border-[#176B50] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="action-filter"
              className="text-xs font-medium text-[#68736E]"
            >
              Action:
            </label>
            <select
              id="action-filter"
              name="action" defaultValue={action}
              onChange={(e) => e.currentTarget.form?.requestSubmit()}
              className="rounded-md border border-[#E0E5E2] bg-white px-2.5 py-1.5 font-mono text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
            >
              <option value="ALL">All actions</option>
              {availableActions.map((action) => (
                <option key={action} value={action}>
                  {action}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="role-filter"
              className="text-xs font-medium text-[#68736E]"
            >
              Role:
            </label>
            <select
              id="role-filter"
              name="role" defaultValue={role}
              onChange={(e) => e.currentTarget.form?.requestSubmit()}
              className="rounded-md border border-[#E0E5E2] bg-white px-2.5 py-1.5 text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
            >
              <option value="ALL">All roles</option>
              <option value="MARKETING">MARKETING</option>
              <option value="ADMISSIONS">ADMISSIONS</option>
            </select>
          </div>
        </div>
        <button type="submit" className="rounded-md bg-[#176B50] px-3 py-2 text-xs text-white">Search</button>
        <Link href="/activity" className="text-xs text-[#176B50] underline">Reset</Link>
      </form>

      <div className="rounded-lg border border-[#E0E5E2] bg-white">
        {logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <ClipboardList className="h-7 w-7 text-[#68736E]" />
            <p className="mt-2 text-sm font-medium text-[#17221E]">
              No matching audit events
            </p>
            <p className="mt-1 text-xs text-[#68736E]">
              Try clearing your search or action filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E0E5E2] bg-[#F7F8FA] text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Actor</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Entity</th>
                  <th className="px-4 py-2.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E5E2]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F7F8FA]">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-[#68736E]">
                      {new Date(log.createdAt).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[#17221E]">
                      {log.userEmail}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex rounded border border-[#E0E5E2] bg-[#F7F8FA] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#17221E]">
                        {log.userRole}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono font-medium text-[#176B50]">
                      {log.action}
                    </td>
                    <td className="px-4 py-2.5 text-[#17221E]">
                      {log.entityType}
                    </td>
                    <td className="max-w-xs truncate px-4 py-2.5 font-mono text-[11px] text-[#68736E]">
                      {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <nav aria-label="Activity pages" className="flex items-center justify-end gap-4 text-xs text-[#176B50]">
        {page > 1 && <Link href={pageUrl(page - 1)}>Previous</Link>}
        <span className="text-[#68736E]">Page {page}</span>
        {hasNext && <Link href={pageUrl(page + 1)}>Next</Link>}
      </nav>
    </div>
  );
}
