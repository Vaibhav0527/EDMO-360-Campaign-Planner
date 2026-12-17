"use client";

import { useState } from "react";
import { Calendar, CheckCircle2, Clock, Target } from "lucide-react";
import {
  WorkflowNav,
  type PlannerStage,
} from "@/components/workspace/WorkflowNav";
import { WORKFLOW_STATE_LABELS } from "@/lib/workflow/state-machine";
import type { WorkflowState } from "@prisma/client";

export interface PlannerBriefSummary {
  id: string;
  institution: string;
  eventType: string;
  program: string;
  title: string;
  dateTime: string;
  audience: string;
  registrationGoal: number;
  paidBudget: number;
  workflowState: WorkflowState;
  recommendations: Array<{
    id: string;
    channel: string;
    audience: string;
    reason: string;
    editedBudget: number;
    costPerRegistration: string;
    estimatedRegistrations: number;
    isSelected: boolean;
  }>;
}

interface PlannerWorkspaceProps {
  briefs: PlannerBriefSummary[];
  initialBriefId?: string;
}

export function PlannerWorkspace({
  briefs,
  initialBriefId,
}: PlannerWorkspaceProps) {
  const [selectedBriefId, setSelectedBriefId] = useState<string>(
    initialBriefId ?? briefs[0]?.id ?? "",
  );
  const [activeStage, setActiveStage] = useState<PlannerStage>("brief");

  const activeBrief = briefs.find((b) => b.id === selectedBriefId) ?? briefs[0];

  if (!activeBrief) {
    return (
      <div className="rounded-lg border border-[#E0E5E2] bg-white p-10 text-center">
        <Target className="mx-auto h-7 w-7 text-[#68736E]" />
        <h2 className="mt-3 text-sm font-semibold text-[#17221E]">
          No campaign briefs found
        </h2>
        <p className="mt-1 text-xs text-[#68736E]">
          Run the database seed or create a brief in the next phase to begin
          planning.
        </p>
      </div>
    );
  }

  const selectedRecommendations = activeBrief.recommendations.filter(
    (r) => r.isSelected,
  );
  const selectedBudget = selectedRecommendations.reduce(
    (sum, r) => sum + r.editedBudget,
    0,
  );
  const selectedRegistrations = selectedRecommendations.reduce(
    (sum, r) => sum + r.estimatedRegistrations,
    0,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#17221E]">
            Campaign Planner
          </h1>
          <p className="mt-0.5 text-xs text-[#68736E]">
            {activeBrief.institution} ·{" "}
            {WORKFLOW_STATE_LABELS[activeBrief.workflowState]}
          </p>
        </div>

        <div className="flex min-w-0 items-center gap-2 sm:max-w-sm">
          <label
            htmlFor="brief-selector"
            className="shrink-0 text-xs font-medium text-[#68736E]"
          >
            Brief:
          </label>
          <select
            id="brief-selector"
            value={activeBrief.id}
            onChange={(e) => setSelectedBriefId(e.target.value)}
            className="min-w-0 w-full truncate rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs font-medium text-[#17221E] focus:border-[#176B50] focus:outline-none"
          >
            {briefs.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title} ({b.program})
              </option>
            ))}
          </select>
        </div>
      </div>

      <WorkflowNav
        activeStage={activeStage}
        onSelectStage={setActiveStage}
        completedStages={
          activeBrief.workflowState === "RECOMMENDATIONS_READY"
            ? ["brief"]
            : []
        }
      />

      {activeStage === "brief" ? (
        <section className="rounded-lg border border-[#E0E5E2] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E0E5E2] pb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#17221E]">
                {activeBrief.title}
              </h2>
              <p className="mt-0.5 text-xs text-[#68736E]">
                {activeBrief.eventType} · {activeBrief.program}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded border border-[#E0E5E2] bg-[#F7F8FA] px-2.5 py-1 font-mono text-[11px] text-[#17221E]">
              <Calendar className="h-3.5 w-3.5 text-[#176B50]" />
              {new Date(activeBrief.dateTime).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </div>

          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-md border border-[#E0E5E2] bg-[#F7F8FA] p-3">
              <dt className="text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
                Registration Goal
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#17221E]">
                {activeBrief.registrationGoal}
              </dd>
            </div>
            <div className="rounded-md border border-[#E0E5E2] bg-[#F7F8FA] p-3">
              <dt className="text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
                Paid Budget
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#17221E]">
                ${activeBrief.paidBudget.toLocaleString()}
              </dd>
            </div>
            <div className="rounded-md border border-[#E0E5E2] bg-[#F7F8FA] p-3">
              <dt className="text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
                Target Audience
              </dt>
              <dd className="mt-1 text-xs leading-relaxed text-[#17221E]">
                {activeBrief.audience}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}

      {activeStage === "plan" ? (
        <section className="space-y-4 rounded-lg border border-[#E0E5E2] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E0E5E2] pb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#17221E]">
                Channel Recommendations
              </h2>
              <p className="mt-0.5 text-xs text-[#68736E]">
                Selected channels: {selectedRecommendations.length} · Est.
                Registrations:{" "}
                <span className="font-mono font-semibold text-[#17221E]">
                  {selectedRegistrations}
                </span>{" "}
                / {activeBrief.registrationGoal} · Budget:{" "}
                <span className="font-mono font-semibold text-[#17221E]">
                  ${selectedBudget.toLocaleString()}
                </span>
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E0E5E2] bg-[#F7F8FA] text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
                  <th className="px-3 py-2">Selected</th>
                  <th className="px-3 py-2">Channel</th>
                  <th className="px-3 py-2">Audience &amp; Rationale</th>
                  <th className="px-3 py-2 text-right">Budget</th>
                  <th className="px-3 py-2 text-right">CPR</th>
                  <th className="px-3 py-2 text-right">Est. Reg.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E5E2]">
                {activeBrief.recommendations.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#F7F8FA]">
                    <td className="px-3 py-2.5">
                      {rec.isSelected ? (
                        <span className="inline-flex items-center gap-1 rounded bg-[#E6F2ED] px-2 py-0.5 text-[11px] font-medium text-[#176B50]">
                          <CheckCircle2 className="h-3 w-3" />
                          Yes
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#68736E]">No</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#17221E]">
                      {rec.channel}
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-[#17221E]">
                        {rec.audience}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#68736E]">
                        {rec.reason}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#17221E]">
                      ${rec.editedBudget.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#68736E]">
                      ${rec.costPerRegistration}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[#17221E]">
                      {rec.estimatedRegistrations}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {activeStage === "assets" ||
      activeStage === "review" ||
      activeStage === "launch" ? (
        <section className="rounded-lg border border-[#E0E5E2] bg-white p-6">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#176B50]" />
            <div>
              <h2 className="text-sm font-semibold text-[#17221E] capitalize">
                {activeStage} Stage Ready for Next Phase
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#68736E]">
                The workflow navigation, database models, and server-side
                authorization gates are in place. Interactive brief editing,
                channel asset generation, compliance checks, and simulated
                launch execution will be wired into this stage next.
              </p>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
