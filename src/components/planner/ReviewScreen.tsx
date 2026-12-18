"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Info,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  COMPLIANCE_LIMITATIONS_NOTE,
  evaluateAssetCompliance,
  type ComplianceViolation,
} from "@/lib/services/compliance.service";
import type { SerializedCampaignAsset } from "@/components/planner/AssetStudio";

interface ReviewScreenProps {
  briefId: string;
  planStatus: "DRAFT" | "APPROVED" | null;
  approvedChannels: string[];
  assets: SerializedCampaignAsset[];
  isLaunched: boolean;
  onEditAssetInStudio: (assetId: string) => void;
  onUpdated: (updatedBrief: unknown) => void;
  onProceedToLaunch: () => void;
}

export function ReviewScreen({
  briefId,
  planStatus,
  approvedChannels,
  assets,
  isLaunched,
  onEditAssetInStudio,
  onUpdated,
  onProceedToLaunch,
}: ReviewScreenProps) {
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const review = useMemo(() => {
    const perAsset = assets.map((asset) => {
      const evaluation = asset.currentVersion
        ? evaluateAssetCompliance({
            assetId: asset.id,
            assetType: asset.assetType,
            channel: asset.channel,
            content: asset.currentVersion.content,
          })
        : {
            passed: false,
            violations: [
              {
                ruleId: "MISSING_ASSET_VERSION",
                assetId: asset.id,
                field: "currentVersion",
                severity: "ERROR" as const,
                explanation: `${asset.title} has no saved version.`,
                suggestedCorrection: "Open in Studio and save or regenerate.",
              },
            ],
          };
      return { asset, evaluation };
    });

    const allViolations: ComplianceViolation[] = perAsset.flatMap(
      (p) => p.evaluation.violations,
    );

    const hasLandingPage = assets.some((a) => a.assetType === "LANDING_PAGE");
    const hasRegForm = assets.some((a) => a.assetType === "REGISTRATION_FORM");
    const hasAllChannels = approvedChannels.every((ch) =>
      assets.some((a) => a.assetType === "AD_COPY" && a.channel === ch),
    );
    const allRequiredPresent =
      planStatus === "APPROVED" &&
      hasLandingPage &&
      hasRegForm &&
      hasAllChannels &&
      assets.length > 0;
    const allApproved =
      allRequiredPresent && assets.every((a) => a.status === "APPROVED");
    const zeroViolations = allViolations.length === 0;

    return {
      perAsset,
      allViolations,
      allRequiredPresent,
      allApproved,
      zeroViolations,
      readyToLaunch:
        planStatus === "APPROVED" &&
        allRequiredPresent &&
        allApproved &&
        zeroViolations,
    };
  }, [assets, approvedChannels, planStatus]);

  async function handleApproveAsset(assetId: string) {
    setError(null);
    setApprovingId(assetId);
    try {
      const res = await fetch(
        `/api/campaigns/${briefId}/assets/${assetId}/approve`,
        { method: "POST" },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Asset approval blocked.");
        return;
      }
      onUpdated(data.brief);
    } catch {
      setError("Network error while approving asset.");
    } finally {
      setApprovingId(null);
    }
  }

  const checklist = [
    {
      label: "Campaign plan approved",
      passed: planStatus === "APPROVED",
    },
    {
      label: "All required assets generated (ad copy, landing page, form)",
      passed: review.allRequiredPresent,
    },
    {
      label: "Zero deterministic compliance violations",
      passed: review.zeroViolations && assets.length > 0,
    },
    {
      label: "Every required asset approved",
      passed: review.allApproved,
    },
  ];

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <section className="min-w-0 space-y-4">
        <div className="rounded-lg border border-[#E0E5E2] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E0E5E2] pb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#17221E]">
                Compliance &amp; Approval Review
              </h2>
              <p className="mt-0.5 text-xs text-[#68736E]">
                Server-enforced checks block approval when limits, prohibited
                claims, or missing email consent are detected.
              </p>
            </div>
            {review.readyToLaunch ? (
              <span className="inline-flex items-center gap-1 rounded bg-[#E6F2ED] px-2.5 py-1 text-[11px] font-semibold text-[#176B50]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Ready to Launch
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-semibold text-[#991B1B]">
                <ShieldAlert className="h-3.5 w-3.5" />
                Action Required
              </span>
            )}
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-md border border-[#F3D0D0] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          {review.perAsset.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#68736E]">
              Generate assets in the Assets stage before running compliance
              review.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {review.perAsset.map(({ asset, evaluation }) => (
                <div
                  key={asset.id}
                  className="rounded-md border border-[#E0E5E2] bg-[#F7F8FA] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#17221E]">
                        {asset.title}
                      </span>
                      <span className="font-mono text-[11px] text-[#68736E]">
                        v{asset.currentVersion?.versionNumber ?? 1}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                          asset.status === "APPROVED"
                            ? "bg-[#E6F2ED] text-[#176B50]"
                            : asset.status === "BLOCKED" || !evaluation.passed
                              ? "bg-[#FEF2F2] text-[#991B1B]"
                              : "bg-[#F3F4F6] text-[#4B5563]"
                        }`}
                      >
                        {!evaluation.passed ? "BLOCKED" : asset.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditAssetInStudio(asset.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E0E5E2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#17221E] hover:bg-[#EEF1EF]"
                      >
                        <span>Open in Studio</span>
                        <ExternalLink className="h-3 w-3 text-[#68736E]" />
                      </button>

                      {asset.status !== "APPROVED" ? (
                        <button
                          type="button"
                          disabled={
                            !evaluation.passed ||
                            approvingId !== null ||
                            isLaunched
                          }
                          onClick={() => void handleApproveAsset(asset.id)}
                          className="inline-flex items-center gap-1 rounded-md bg-[#176B50] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#125640] disabled:opacity-50"
                        >
                          <ShieldCheck className="h-3 w-3" />
                          <span>
                            {approvingId === asset.id
                              ? "Approving..."
                              : "Approve"}
                          </span>
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {evaluation.violations.length > 0 ? (
                    <ul className="mt-3 space-y-2">
                      {evaluation.violations.map((v, idx) => (
                        <li
                          key={`${v.ruleId}-${v.field}-${idx}`}
                          className="rounded border border-[#F3D0D0] bg-white p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-[#991B1B]">
                              {v.ruleId} · field: {v.field}
                            </span>
                            <span className="rounded bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#991B1B]">
                              {v.severity}
                            </span>
                          </div>
                          <p className="mt-1 text-[#17221E]">{v.explanation}</p>
                          <p className="mt-1 text-[11px] text-[#68736E]">
                            Suggestion: {v.suggestedCorrection}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#176B50]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>All deterministic compliance checks passed.</span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-[#E0E5E2] bg-white p-4 text-[11px] text-[#68736E]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#176B50]" />
          <span>{COMPLIANCE_LIMITATIONS_NOTE}</span>
        </div>
      </section>

      <aside className="space-y-4">
        <div className="rounded-lg border border-[#E0E5E2] bg-white p-4">
          <h3 className="border-b border-[#E0E5E2] pb-2.5 text-xs font-semibold uppercase tracking-wider text-[#68736E]">
            Launch Readiness Checklist
          </h3>

          <ul className="mt-3 space-y-2.5 text-xs">
            {checklist.map((item) => (
              <li key={item.label} className="flex items-start gap-2">
                {item.passed ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#176B50]" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#991B1B]" />
                )}
                <span
                  className={
                    item.passed ? "text-[#17221E]" : "font-medium text-[#991B1B]"
                  }
                >
                  {item.label}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 border-t border-[#E0E5E2] pt-3">
            <button
              type="button"
              disabled={!review.readyToLaunch}
              onClick={onProceedToLaunch}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#176B50] px-3 py-2 text-xs font-medium text-white hover:bg-[#125640] disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Proceed to Launch Gate</span>
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
