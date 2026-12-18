"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { WorkflowState } from "@prisma/client";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Info,
  Rocket,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { evaluateLaunchReadiness } from "@/lib/services/launch.service";
import type { SerializedCampaignAsset } from "@/components/planner/AssetStudio";
import type { SerializedRecommendation } from "@/components/planner/PlanComparison";

export interface SerializedLaunchRecord {
  id: string;
  status: string;
  launchedAt: string;
  summary: {
    simulatedOnly?: boolean;
    launchedAt?: string;
    totalBudget?: number;
    totalEstimatedRegistrations?: number;
    channels?: Array<{
      channel: string;
      allocatedBudget: number;
      estimatedRegistrations: number;
    }>;
    assets?: Array<{
      id: string;
      title: string;
      assetType: string;
      channel: string | null;
      versionNumber: number;
    }>;
  };
}

interface LaunchScreenProps {
  briefId: string;
  title: string;
  program: string;
  registrationGoal: number;
  workflowState: WorkflowState;
  plan: {
    status: "DRAFT" | "APPROVED";
    totalSelectedBudget: number;
    totalEstimatedRegistrations: number;
  } | null;
  recommendations: SerializedRecommendation[];
  assets: SerializedCampaignAsset[];
  launchRecord: SerializedLaunchRecord | null;
  onUpdated: (updatedBrief: unknown) => void;
}

export function LaunchScreen({
  briefId,
  title,
  program,
  registrationGoal,
  workflowState,
  plan,
  recommendations,
  assets,
  launchRecord,
  onUpdated,
}: LaunchScreenProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedChannels = useMemo(
    () => recommendations.filter((r) => r.isSelected),
    [recommendations],
  );

  const totalBudget =
    plan?.totalSelectedBudget ??
    selectedChannels.reduce((s, r) => s + r.editedBudget, 0);
  const totalEstReg =
    plan?.totalEstimatedRegistrations ??
    selectedChannels.reduce((s, r) => s + r.estimatedRegistrations, 0);
  const goalCoveragePct =
    registrationGoal > 0
      ? Math.round((totalEstReg / registrationGoal) * 100)
      : 0;

  const readiness = useMemo(
    () =>
      evaluateLaunchReadiness({
        workflowState,
        plan: plan
          ? {
              status: plan.status,
              selections: selectedChannels.map((r) => ({ channel: r.channel })),
            }
          : null,
        assets,
      }),
    [workflowState, plan, selectedChannels, assets],
  );

  const adCopies = assets.filter((a) => a.assetType === "AD_COPY");
  const landingPage = assets.find((a) => a.assetType === "LANDING_PAGE");
  const regForm = assets.find((a) => a.assetType === "REGISTRATION_FORM");

  async function handleConfirmLaunch() {
    setError(null);
    setLaunching(true);
    try {
      const res = await fetch(`/api/campaigns/${briefId}/launch`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Campaign launch blocked.");
        setConfirmOpen(false);
        return;
      }
      setConfirmOpen(false);
      onUpdated(data.brief);
    } catch {
      setError("Network error while executing simulated launch.");
      setConfirmOpen(false);
    } finally {
      setLaunching(false);
    }
  }

  if (workflowState === "LAUNCHED" && launchRecord) {
    const summary = launchRecord.summary;
    const channels = summary.channels ?? [];
    const launchedAssets = summary.assets ?? [];

    return (
      <div className="space-y-5">
        <section className="rounded-lg border border-[#B7DFCE] bg-[#E6F2ED] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#176B50] text-white">
                <Rocket className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#176B50]">
                  Simulated Live · {launchRecord.status}
                </p>
                <h2 className="mt-0.5 text-base font-semibold text-[#17221E]">
                  {title} ({program})
                </h2>
                <p className="mt-1 text-xs text-[#17221E]">
                  Launched on{" "}
                  <span className="font-mono font-medium">
                    {new Date(launchRecord.launchedAt).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>{" "}
                  · Simulated launch only — no external ad platforms were
                  called.
                </p>
              </div>
            </div>

            <Link
              href="/activity"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#176B50] bg-white px-3 py-1.5 text-xs font-medium text-[#176B50] hover:bg-[#F7F8FA]"
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>View Activity Log</span>
            </Link>
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-lg border border-[#E0E5E2] bg-white p-5">
            <h3 className="border-b border-[#E0E5E2] pb-2.5 text-xs font-semibold uppercase tracking-wider text-[#68736E]">
              Simulated Live Channels ({channels.length})
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E0E5E2] text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
                    <th className="py-2">Channel</th>
                    <th className="py-2 text-right">Budget</th>
                    <th className="py-2 text-right">Est. Reg.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E0E5E2]">
                  {channels.map((ch) => (
                    <tr key={ch.channel}>
                      <td className="py-2 font-mono font-semibold text-[#17221E]">
                        {ch.channel}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-[#17221E]">
                        ${ch.allocatedBudget.toLocaleString()}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-[#17221E]">
                        {ch.estimatedRegistrations}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-lg border border-[#E0E5E2] bg-white p-5">
            <h3 className="border-b border-[#E0E5E2] pb-2.5 text-xs font-semibold uppercase tracking-wider text-[#68736E]">
              Approved Asset Versions ({launchedAssets.length})
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              {launchedAssets.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between rounded border border-[#E0E5E2] bg-[#F7F8FA] px-3 py-2"
                >
                  <span className="font-medium text-[#17221E]">{a.title}</span>
                  <span className="rounded bg-[#E6F2ED] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#176B50]">
                    v{a.versionNumber} · APPROVED
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-[#E0E5E2] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E0E5E2] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#17221E]">
              Launch Readiness &amp; Confirmation
            </h2>
            <p className="mt-0.5 text-xs text-[#68736E]">
              Server-side gates verify plan approval, all required assets,
              current versions, and compliance before simulated launch.
            </p>
          </div>
          <button
            type="button"
            disabled={!readiness.ready || launching}
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#176B50] px-4 py-2 text-xs font-medium text-white hover:bg-[#125640] disabled:opacity-50"
          >
            <Rocket className="h-3.5 w-3.5" />
            <span>Launch Simulated Campaign</span>
          </button>
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-md border border-[#F3D0D0] bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#991B1B]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border border-[#E0E5E2] bg-[#F7F8FA] p-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
              Approved Channels
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#17221E]">
              {selectedChannels.length}
            </p>
          </div>
          <div className="rounded-md border border-[#E0E5E2] bg-[#F7F8FA] p-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
              Total Selected Budget
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#17221E]">
              ${totalBudget.toLocaleString()}
            </p>
          </div>
          <div className="rounded-md border border-[#E0E5E2] bg-[#F7F8FA] p-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
              Est. Registrations
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#17221E]">
              {totalEstReg} / {registrationGoal} ({goalCoveragePct}%)
            </p>
          </div>
          <div className="rounded-md border border-[#E0E5E2] bg-[#F7F8FA] p-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
              Compliance Status
            </p>
            <p
              className={`mt-1 text-sm font-semibold ${
                readiness.compliancePassed && assets.length > 0
                  ? "text-[#176B50]"
                  : "text-[#991B1B]"
              }`}
            >
              {readiness.compliancePassed && assets.length > 0
                ? "Passed (0 errors)"
                : `${readiness.violations.length} violation(s)`}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <div className="rounded-md border border-[#E0E5E2] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#68736E]">
              Approved Ad Copies ({adCopies.length})
            </h3>
            <ul className="mt-2.5 space-y-2 text-xs">
              {adCopies.map((ad) => (
                <li
                  key={ad.id}
                  className="flex items-center justify-between rounded bg-[#F7F8FA] px-3 py-2"
                >
                  <span className="font-medium text-[#17221E]">{ad.title}</span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                    {ad.status === "APPROVED" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#176B50]" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-[#991B1B]" />
                    )}
                    <span>
                      v{ad.currentVersion?.versionNumber ?? 1} · {ad.status}
                    </span>
                  </span>
                </li>
              ))}
              {adCopies.length === 0 ? (
                <li className="text-[#68736E]">No ad copy assets generated.</li>
              ) : null}
            </ul>
          </div>

          <div className="rounded-md border border-[#E0E5E2] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#68736E]">
              Shared Experiences
            </h3>
            <ul className="mt-2.5 space-y-2 text-xs">
              <li className="flex items-center justify-between rounded bg-[#F7F8FA] px-3 py-2">
                <span className="font-medium text-[#17221E]">
                  Landing Page Approval
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                  {landingPage?.status === "APPROVED" ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#176B50]" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-[#991B1B]" />
                  )}
                  <span>
                    {landingPage
                      ? `v${landingPage.currentVersion?.versionNumber ?? 1} · ${landingPage.status}`
                      : "MISSING"}
                  </span>
                </span>
              </li>

              <li className="flex items-center justify-between rounded bg-[#F7F8FA] px-3 py-2">
                <span className="font-medium text-[#17221E]">
                  Registration Form Approval
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                  {regForm?.status === "APPROVED" ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#176B50]" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-[#991B1B]" />
                  )}
                  <span>
                    {regForm
                      ? `v${regForm.currentVersion?.versionNumber ?? 1} · ${regForm.status}`
                      : "MISSING"}
                  </span>
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-md border border-[#E0E5E2] bg-[#F7F8FA] px-3.5 py-2.5 text-[11px] text-[#68736E]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#176B50]" />
          <span>
            Simulated launch only: confirming launch records a{" "}
            <code className="font-mono">SIMULATED_LIVE</code> snapshot and audit
            event without calling external ad networks.
          </span>
        </div>
      </div>

      {confirmOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="launch-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
        >
          <div className="w-full max-w-md rounded-lg border border-[#E0E5E2] bg-white p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#176B50]" />
                <h3
                  id="launch-confirm-title"
                  className="text-sm font-semibold text-[#17221E]"
                >
                  Confirm Simulated Campaign Launch
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close confirmation dialog"
                onClick={() => setConfirmOpen(false)}
                className="rounded p-1 text-[#68736E] hover:bg-[#F7F8FA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#68736E]">
              You are about to mark{" "}
              <span className="font-semibold text-[#17221E]">{title}</span> as{" "}
              <span className="font-mono font-semibold text-[#176B50]">
                SIMULATED_LIVE
              </span>{" "}
              across {selectedChannels.length} channel(s) ($
              {totalBudget.toLocaleString()} total budget, {assets.length}{" "}
              approved assets). No external advertising platforms will be
              called.
            </p>

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-[#E0E5E2] pt-3">
              <button
                type="button"
                disabled={launching}
                onClick={() => setConfirmOpen(false)}
                className="rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs font-medium text-[#17221E] hover:bg-[#F7F8FA]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={launching}
                onClick={() => void handleConfirmLaunch()}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#176B50] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#125640] disabled:opacity-60"
              >
                <Rocket className="h-3.5 w-3.5" />
                <span>
                  {launching
                    ? "Launching..."
                    : "Confirm Simulated Launch"}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
