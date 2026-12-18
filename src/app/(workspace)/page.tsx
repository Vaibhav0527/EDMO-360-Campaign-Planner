import { isDemoTestBrief } from "@/lib/demo-briefs";
import Link from "next/link";
import { ArrowUpRight, Calendar, Layers, Plus, Target } from "lucide-react";
import { requireMarketingPageAccess } from "@/lib/auth/session";
import { listEventBriefs } from "@/lib/repositories/brief.repository";
import { countAuditLogs } from "@/lib/repositories/audit.repository";
import { WORKFLOW_STATE_LABELS } from "@/lib/workflow/state-machine";

export default async function CampaignOverviewPage({ searchParams }: { searchParams: Promise<{ tests?: string }> }) {
  const user = await requireMarketingPageAccess();
  const [allBriefs, auditCount] = await Promise.all([
    listEventBriefs(),
    countAuditLogs(),
  ]);

  const showTests = (await searchParams).tests === "show";
  const regular = allBriefs.filter((brief) => !isDemoTestBrief(brief.title));
  const testCount = allBriefs.length - regular.length;
  const briefs = showTests || !regular.length ? allBriefs : regular;

  const totalGoal = briefs.reduce((sum, b) => sum + b.registrationGoal, 0);
  const totalBudget = briefs.reduce((sum, b) => sum + b.paidBudget, 0);
  const launchedCount = briefs.filter(
    (b) => b.workflowState === "LAUNCHED",
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#17221E]">
            Campaign Overview
          </h1>
          <p className="mt-0.5 text-xs text-[#68736E]">
            Signed in as {user.name} · {user.title}
          </p>
        </div>
        <Link
          href="/planner"
          className="inline-flex items-center gap-1.5 self-start rounded-md bg-[#176B50] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#125640] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176B50]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Open Campaign Planner</span>
        </Link>
      </div>

      {testCount > 0 && regular.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52635C]">
          <span>{testCount} test campaigns {showTests ? "included in" : "excluded from"} campaign totals. Audit events include all campaigns.</span>
          <Link className="font-medium text-[#176B50] underline" href={showTests ? "/" : "/?tests=show"}>
            {showTests ? "Hide test campaigns" : "Show test campaigns"}
          </Link>
        </div>
      )}
      <div className="grid divide-y divide-[#E0E5E2] rounded-md border border-[#E0E5E2] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <div className="p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
            Campaign Briefs
          </p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#17221E]">
            {briefs.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#68736E]">
            {launchedCount} launched
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
            Registration Goal
          </p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#17221E]">
            {totalGoal.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-[#68736E]">
            Combined target
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
            Paid Media Budget
          </p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#17221E]">
            ${totalBudget.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-[#68736E]">
            Across displayed briefs
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
            Audit Events
          </p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#17221E]">
            {auditCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#68736E]">
            Tracked actions
          </p>
        </div>
      </div>

      <section className="rounded-lg border border-[#E0E5E2] bg-white">
        <div className="flex items-center justify-between border-b border-[#E0E5E2] px-4 py-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#176B50]" />
            <h2 className="text-sm font-semibold text-[#17221E]">
              Enrollment Event Campaigns
            </h2>
          </div>
          <Link
            href="/activity"
            className="text-xs font-medium text-[#176B50] hover:underline"
          >
            View activity log
          </Link>
        </div>

        {briefs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <Target className="h-7 w-7 text-[#68736E]" />
            <p className="mt-2 text-sm font-medium text-[#17221E]">
              No event briefs yet
            </p>
            <p className="mt-1 max-w-sm text-xs text-[#68736E]">
              Open the Campaign Planner to create an event brief and generate
              channel recommendations.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E0E5E2] bg-[#F7F8FA] text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
                  <th className="px-4 py-2.5">Campaign Title</th>
                  <th className="px-4 py-2.5">Program</th>
                  <th className="px-4 py-2.5">Event Date</th>
                  <th className="px-4 py-2.5 text-right">Goal</th>
                  <th className="px-4 py-2.5 text-right">Paid Budget</th>
                  <th className="px-4 py-2.5">Workflow Stage</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E5E2]">
                {briefs.map((brief) => (
                  <tr
                    key={brief.id}
                    className="transition-colors hover:bg-[#F7F8FA]"
                  >
                    <td className="px-4 py-3 font-medium text-[#17221E]">
                      <div>{brief.title}</div>
                      <div className="mt-0.5 text-[11px] font-normal text-[#68736E]">
                        {brief.eventType} · {brief._count.recommendations}{" "}
                        channels
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#17221E]">
                      {brief.program}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#68736E]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(brief.dateTime).toLocaleDateString("en-US", {
                          timeZone: brief.timezone,
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#17221E]">
                      {brief.registrationGoal}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#17221E]">
                      ${brief.paidBudget.toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center rounded border border-[#E0E5E2] bg-[#F7F8FA] px-2 py-0.5 text-[11px] font-medium text-[#17221E]">
                        {WORKFLOW_STATE_LABELS[brief.workflowState]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/planner?briefId=${brief.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E0E5E2] bg-white px-2.5 py-1 text-xs font-medium text-[#17221E] transition-colors hover:border-[#176B50] hover:text-[#176B50]"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
