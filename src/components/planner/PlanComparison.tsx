"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  RefreshCw,
  Save,
  ShieldCheck,
} from "lucide-react";
import {
  CPR_DISCLAIMER,
  computeEstimatedRegistrations,
} from "@/lib/services/recommendation-engine";

export interface SerializedRecommendation {
  id: string;
  channel: string;
  audience: string;
  reason: string;
  recommendedBudget: number;
  editedBudget: number;
  costPerRegistration: string;
  estimatedRegistrations: number;
  isSelected: boolean;
}

interface PlanComparisonProps {
  briefId: string;
  paidBudget: number;
  registrationGoal: number;
  recommendations: SerializedRecommendation[];
  planStatus: "DRAFT" | "APPROVED" | null;
  planApprovedAt: string | null;
  isLaunched: boolean;
  onUpdated: (updatedBrief: unknown) => void;
}

export function PlanComparison({
  briefId,
  paidBudget,
  registrationGoal,
  recommendations,
  planStatus,
  planApprovedAt,
  isLaunched,
  onUpdated,
}: PlanComparisonProps) {
  const [rows, setRows] = useState<
    Array<{ id: string; editedBudget: number; isSelected: boolean }>
  >(() =>
    recommendations.map((r) => ({
      id: r.id,
      editedBudget: r.editedBudget,
      isSelected: r.isSelected,
    })),
  );

  function syncRowsFromBrief(updatedBrief: unknown) {
    const recs = (
      updatedBrief as { recommendations?: SerializedRecommendation[] }
    )?.recommendations;
    if (Array.isArray(recs)) {
      setRows(
        recs.map((r) => ({
          id: r.id,
          editedBudget: r.editedBudget,
          isSelected: r.isSelected,
        })),
      );
    }
  }
  const [busy, setBusy] = useState<"regen" | "save" | "approve" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const rowMap = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);

  const metrics = useMemo(() => {
    let selectedCount = 0;
    let selectedBudget = 0;
    let estimatedRegistrations = 0;

    for (const rec of recommendations) {
      const state = rowMap.get(rec.id);
      const isSelected = state?.isSelected ?? rec.isSelected;
      const budget = state?.editedBudget ?? rec.editedBudget;
      const cpr = Number(rec.costPerRegistration);
      if (isSelected) {
        selectedCount += 1;
        selectedBudget += budget;
        estimatedRegistrations += computeEstimatedRegistrations(budget, cpr);
      }
    }

    const remainingBudget = paidBudget - selectedBudget;
    const coveragePct =
      registrationGoal > 0
        ? Math.min(100, Math.round((estimatedRegistrations / registrationGoal) * 100))
        : 0;
    const rawCoveragePct =
      registrationGoal > 0
        ? Math.round((estimatedRegistrations / registrationGoal) * 100)
        : 0;

    return {
      selectedCount,
      selectedBudget,
      remainingBudget,
      estimatedRegistrations,
      coveragePct,
      rawCoveragePct,
      isOverBudget: selectedBudget > paidBudget,
    };
  }, [recommendations, rowMap, paidBudget, registrationGoal]);

  function updateRow(id: string, patch: Partial<{ editedBudget: number; isSelected: boolean }>) {
    setError(null);
    setNotice(null);
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    );
  }

  async function handleRegenerate() {
    setError(null);
    setNotice(null);
    setBusy("regen");
    try {
      const res = await fetch(`/api/campaigns/${briefId}/recommendations`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Failed to regenerate recommendations.");
        return;
      }
      syncRowsFromBrief(data.brief);
      setNotice("Recommendations regenerated from current brief.");
      onUpdated(data.brief);
    } catch {
      setError("Network error while regenerating recommendations.");
    } finally {
      setBusy(null);
    }
  }

  async function handleSaveEdits() {
    setError(null);
    setNotice(null);
    setBusy("save");
    try {
      const res = await fetch(`/api/campaigns/${briefId}/recommendations`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recommendations: rows.map((r) => ({
            recommendationId: r.id,
            editedBudget: r.editedBudget,
            isSelected: r.isSelected,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Failed to save recommendation edits.");
        return;
      }
      syncRowsFromBrief(data.brief);
      setNotice("Channel budgets and selections saved.");
      onUpdated(data.brief);
    } catch {
      setError("Network error while saving edits.");
    } finally {
      setBusy(null);
    }
  }

  async function handleApprovePlan() {
    setError(null);
    setNotice(null);

    if (metrics.selectedCount === 0) {
      setError("Select at least one campaign channel before approving the plan.");
      return;
    }
    if (metrics.isOverBudget) {
      setError(
        `Selected budget ($${metrics.selectedBudget.toLocaleString()}) exceeds brief paid budget ($${paidBudget.toLocaleString()}).`,
      );
      return;
    }

    setBusy("approve");
    try {
      const res = await fetch(`/api/campaigns/${briefId}/plan/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selections: rows.map((r) => ({
            recommendationId: r.id,
            editedBudget: r.editedBudget,
            isSelected: r.isSelected,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Failed to approve campaign plan.");
        return;
      }
      syncRowsFromBrief(data.brief);
      setNotice("Campaign plan approved and persisted.");
      onUpdated(data.brief);
    } catch {
      setError("Network error while approving plan.");
    } finally {
      setBusy(null);
    }
  }

  if (recommendations.length === 0) {
    return (
      <div className="rounded-lg border border-[#E0E5E2] bg-white p-8 text-center">
        <p className="text-sm font-semibold text-[#17221E]">
          No recommendations generated yet
        </p>
        <p className="mt-1 text-xs text-[#68736E]">
          Generate 4–6 contextual channel options from your event brief to build
          and approve a campaign plan.
        </p>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleRegenerate()}
          className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#176B50] px-4 py-2 text-xs font-medium text-white hover:bg-[#125640] disabled:opacity-60"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>
            {busy === "regen" ? "Generating..." : "Generate Recommendations"}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
      <section className="min-w-0 rounded-lg border border-[#E0E5E2] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E0E5E2] px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-[#17221E]">
              Channel Comparison
            </h2>
            <p className="mt-0.5 text-[11px] text-[#68736E]">
              {recommendations.length} contextual options · Est. registrations ={" "}
              <code className="font-mono">floor(budget / CPR)</code>
            </p>
          </div>

          <button
            type="button"
            disabled={busy !== null || isLaunched}
            onClick={() => void handleRegenerate()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E0E5E2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#17221E] hover:bg-[#F7F8FA] disabled:opacity-60"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#68736E]" />
            <span>{busy === "regen" ? "Regenerating..." : "Regenerate"}</span>
          </button>
        </div>

        {error ? (
          <div
            role="alert"
            className="m-4 flex items-start gap-2 rounded-md border border-[#F3D0D0] bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#991B1B]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {notice ? (
          <div className="m-4 flex items-start gap-2 rounded-md border border-[#B7DFCE] bg-[#E6F2ED] px-3 py-2.5 text-xs text-[#176B50]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        ) : null}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E0E5E2] bg-[#F7F8FA] text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
                <th className="px-3 py-2.5">Use</th>
                <th className="px-3 py-2.5">Channel</th>
                <th className="px-3 py-2.5">Audience &amp; Rationale</th>
                <th className="px-3 py-2.5 text-right">Budget (USD)</th>
                <th className="px-3 py-2.5 text-right">Assumed CPR*</th>
                <th className="px-3 py-2.5 text-right">Est. Reg.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E0E5E2]">
              {recommendations.map((rec) => {
                const state = rowMap.get(rec.id);
                const isSelected = state?.isSelected ?? rec.isSelected;
                const budget = state?.editedBudget ?? rec.editedBudget;
                const cpr = Number(rec.costPerRegistration);
                const isZeroCpr = cpr <= 0;
                const estReg = computeEstimatedRegistrations(budget, cpr);

                return (
                  <tr
                    key={rec.id}
                    className={isSelected ? "bg-white" : "bg-[#FAFAFA] opacity-75"}
                  >
                    <td className="px-3 py-3 align-top">
                      <input
                        type="checkbox"
                        aria-label={`Select ${rec.channel}`}
                        disabled={isLaunched}
                        checked={isSelected}
                        onChange={(e) =>
                          updateRow(rec.id, { isSelected: e.target.checked })
                        }
                        className="mt-0.5 h-4 w-4 rounded border-[#E0E5E2] accent-[#176B50]"
                      />
                    </td>
                    <td className="px-3 py-3 align-top font-mono font-semibold text-[#17221E]">
                      {rec.channel}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <p className="font-medium text-[#17221E]">
                        {rec.audience}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[#68736E]">
                        {rec.reason}
                      </p>
                    </td>
                    <td className="px-3 py-3 align-top text-right">
                      {isZeroCpr ? (
                        <span className="font-mono tabular-nums text-[#68736E]">
                          $0
                        </span>
                      ) : (
                        <input
                          type="number"
                          min={0}
                          step={1}
                          aria-label={`${rec.channel} budget`}
                          disabled={isLaunched}
                          value={budget}
                          onChange={(e) => {
                            const val = Math.max(
                              0,
                              Math.floor(Number(e.target.value) || 0),
                            );
                            updateRow(rec.id, { editedBudget: val });
                          }}
                          className="w-24 rounded-md border border-[#E0E5E2] bg-white px-2 py-1 text-right font-mono text-xs tabular-nums text-[#17221E] focus:border-[#176B50] focus:outline-none disabled:bg-[#F7F8FA]"
                        />
                      )}
                    </td>
                    <td className="px-3 py-3 align-top text-right font-mono tabular-nums text-[#68736E]">
                      {isZeroCpr ? "$0 (N/A)" : `$${cpr}`}
                    </td>
                    <td className="px-3 py-3 align-top text-right font-mono font-semibold tabular-nums text-[#17221E]">
                      {estReg}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex items-start gap-2 border-t border-[#E0E5E2] bg-[#F7F8FA] px-4 py-2.5 text-[11px] text-[#68736E]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#176B50]" />
          <span>* {CPR_DISCLAIMER}</span>
        </div>
      </section>

      <aside className="space-y-4">
        <div className="rounded-lg border border-[#E0E5E2] bg-white p-4">
          <div className="flex items-center justify-between border-b border-[#E0E5E2] pb-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#68736E]">
              Plan Summary
            </h3>
            {planStatus === "APPROVED" ? (
              <span className="rounded bg-[#E6F2ED] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#176B50]">
                Approved
              </span>
            ) : (
              <span className="rounded bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#4B5563]">
                Draft
              </span>
            )}
          </div>

          <dl className="mt-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <dt className="text-[#68736E]">Selected Channels</dt>
              <dd className="font-mono font-semibold tabular-nums text-[#17221E]">
                {metrics.selectedCount} / {recommendations.length}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#68736E]">Selected Budget</dt>
              <dd className="font-mono font-semibold tabular-nums text-[#17221E]">
                ${metrics.selectedBudget.toLocaleString()}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-[#E0E5E2] pb-2.5">
              <dt className="text-[#68736E]">Remaining Budget</dt>
              <dd
                className={`font-mono font-semibold tabular-nums ${
                  metrics.isOverBudget ? "text-[#991B1B]" : "text-[#176B50]"
                }`}
              >
                {metrics.isOverBudget
                  ? `-$${Math.abs(metrics.remainingBudget).toLocaleString()} over`
                  : `$${metrics.remainingBudget.toLocaleString()}`}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#68736E]">Est. Registrations</dt>
              <dd className="font-mono font-semibold tabular-nums text-[#17221E]">
                {metrics.estimatedRegistrations}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#68736E]">Registration Goal</dt>
              <dd className="font-mono tabular-nums text-[#17221E]">
                {registrationGoal}
              </dd>
            </div>
          </dl>

          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#68736E]">Goal Coverage</span>
              <span className="font-mono font-semibold tabular-nums text-[#17221E]">
                {metrics.rawCoveragePct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#E0E5E2]">
              <div
                className="h-full bg-[#176B50] transition-all"
                style={{ width: `${metrics.coveragePct}%` }}
              />
            </div>
          </div>

          {planStatus === "APPROVED" && planApprovedAt ? (
            <p className="mt-3 text-[11px] text-[#68736E]">
              Approved on{" "}
              <span className="font-mono">
                {new Date(planApprovedAt).toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </p>
          ) : null}

          <div className="mt-4 space-y-2 border-t border-[#E0E5E2] pt-3">
            <button
              type="button"
              disabled={busy !== null || isLaunched}
              onClick={() => void handleSaveEdits()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#E0E5E2] bg-white px-3 py-2 text-xs font-medium text-[#17221E] hover:bg-[#F7F8FA] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5 text-[#68736E]" />
              <span>{busy === "save" ? "Saving..." : "Save Draft Edits"}</span>
            </button>

            <button
              type="button"
              disabled={
                busy !== null ||
                isLaunched ||
                metrics.selectedCount === 0 ||
                metrics.isOverBudget
              }
              onClick={() => void handleApprovePlan()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#176B50] px-3 py-2 text-xs font-medium text-white hover:bg-[#125640] disabled:opacity-60"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>
                {busy === "approve"
                  ? "Approving Plan..."
                  : planStatus === "APPROVED"
                    ? "Re-approve Plan"
                    : "Approve Campaign Plan"}
              </span>
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
