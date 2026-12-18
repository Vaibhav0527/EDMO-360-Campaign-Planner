"use client";

import { versionLabel } from "@/lib/asset-origin";
import { useState } from "react";
import type { AssetStatus, AssetType, CampaignChannel } from "@prisma/client";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Globe,
  History,
  Mail,
  Megaphone,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  CHANNEL_COPY_LIMITS,
  type GeneratedAdCopyContent,
  type GeneratedLandingPageContent,
  type GeneratedRegistrationFormContent,
} from "@/lib/providers/text-generator/types";

export interface SerializedAssetVersion {
  id: string;
  versionNumber: number;
  content: unknown;
  generatorProvider: string;
  manuallyEdited?: boolean;
  createdAt: string;
}

export interface SerializedCampaignAsset {
  id: string;
  assetType: AssetType;
  channel: CampaignChannel | null;
  title: string;
  status: AssetStatus;
  currentVersion: SerializedAssetVersion | null;
  versions: SerializedAssetVersion[];
}

interface AssetStudioProps {
  briefId: string;
  planStatus: "DRAFT" | "APPROVED" | null;
  assets: SerializedCampaignAsset[];
  initialAssetId?: string | null;
  isLaunched: boolean;
  onUpdated: (updatedBrief: unknown) => void;
}


function getAssetIcon(assetType: AssetType) {
  switch (assetType) {
    case "AD_COPY":
      return Megaphone;
    case "LANDING_PAGE":
      return Globe;
    case "REGISTRATION_FORM":
      return FileText;
  }
}

function CharacterCounter({
  current,
  max,
}: {
  current: number;
  max?: number;
}) {
  const over = max !== undefined && current > max;
  return (
    <span
      className={`font-mono text-[11px] tabular-nums ${
        over ? "font-semibold text-[#991B1B]" : "text-[#68736E]"
      }`}
    >
      {current}
      {max !== undefined ? ` / ${max}` : ""} chars
    </span>
  );
}

function AssetPreview({
  assetType,
  channel,
  draftContent,
}: {
  assetType: AssetType;
  channel: CampaignChannel | null;
  draftContent: unknown;
}) {
  if (assetType === "AD_COPY") {
    const ad = draftContent as GeneratedAdCopyContent;
    if (channel === "GOOGLE_SEARCH") {
      return (
        <div className="rounded-md border border-[#E0E5E2] bg-white p-4">
          <p className="text-[11px] font-medium text-[#17221E]">
            Sponsored · connected.example.edu/events
          </p>
          <p className="mt-1 text-sm font-semibold text-[#1A0DAB]">
            {ad.headline || "Headline preview"}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#4D5156]">
            {ad.description || "Description preview"}
          </p>
        </div>
      );
    }

    if (channel === "EMAIL") {
      return (
        <div className="rounded-md border border-[#E0E5E2] bg-white">
          <div className="border-b border-[#E0E5E2] bg-[#F7F8FA] px-3.5 py-2.5 text-[11px]">
            <p className="text-[#68736E]">
              From: Connected University &lt;admissions@connected.example.edu&gt;
            </p>
            <p className="mt-0.5 font-semibold text-[#17221E]">
              Subject: {ad.headline}
            </p>
            <p className="mt-0.5 text-[#68736E]">Preview: {ad.description}</p>
          </div>
          <div className="space-y-3 p-4 text-xs text-[#17221E]">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#176B50]">
              <Mail className="h-3.5 w-3.5" />
              <span>Connected University</span>
            </div>
            <p className="leading-relaxed">{ad.primaryText}</p>
            <span className="inline-block rounded-md bg-[#176B50] px-3 py-1.5 text-xs font-medium text-white">
              {ad.cta}
            </span>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-md border border-[#E0E5E2] bg-white">
        <div className="flex items-center gap-2 border-b border-[#E0E5E2] px-3.5 py-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-[#142B26] text-[10px] font-semibold text-white">
            CU
          </div>
          <div>
            <p className="text-xs font-semibold text-[#17221E]">
              Connected University
            </p>
            <p className="text-[10px] text-[#68736E]">
              {channel === "ORGANIC" ? "Organic Post" : `${channel} · Sponsored`}
            </p>
          </div>
        </div>
        <div className="p-3.5 text-xs leading-relaxed text-[#17221E]">
          {ad.primaryText}
        </div>
        <div className="border-t border-[#E0E5E2] bg-[#F7F8FA] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#17221E]">
                {ad.headline}
              </p>
              <p className="mt-0.5 line-clamp-2 text-[11px] text-[#68736E]">
                {ad.description}
              </p>
            </div>
            <span className="shrink-0 rounded-md border border-[#E0E5E2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#17221E]">
              {ad.cta}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (assetType === "LANDING_PAGE") {
    const lp = draftContent as GeneratedLandingPageContent;
    return (
      <div className="overflow-hidden rounded-md border border-[#E0E5E2] bg-white">
        <div className="border-b border-[#E0E5E2] bg-[#F7F8FA] px-3 py-1.5 font-mono text-[10px] text-[#68736E]">
          connected.example.edu/events
        </div>
        <div className="space-y-3 p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#176B50]">
            Connected University
          </p>
          <h4 className="text-sm font-semibold text-[#17221E]">
            {lp.heroHeadline}
          </h4>
          <p className="text-xs text-[#68736E]">{lp.heroSubheadline}</p>
          <p className="text-xs leading-relaxed text-[#17221E]">
            {lp.eventSummary}
          </p>
          <ul className="space-y-1 border-t border-[#E0E5E2] pt-2.5 text-[11px] text-[#17221E]">
            {(lp.valuePropositions ?? []).map((item, i) => (
              <li key={i} className="flex items-start gap-1.5">
                <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-[#176B50]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="pt-1">
            <span className="inline-block rounded-md bg-[#176B50] px-3 py-1.5 text-xs font-medium text-white">
              {lp.ctaLabel}
            </span>
          </div>
          <p className="font-mono text-[10px] text-[#68736E]">
            Questions: {lp.contactEmail}
          </p>
        </div>
      </div>
    );
  }

  const form = draftContent as GeneratedRegistrationFormContent;
  return (
    <div className="rounded-md border border-[#E0E5E2] bg-white p-4">
      <h4 className="text-xs font-semibold text-[#17221E]">{form.title}</h4>
      <div className="mt-3 space-y-2.5">
        {(form.fields ?? [])
          .filter((f) => f.name !== "email_consent")
          .map((field) => (
            <div key={field.name} className="space-y-1">
              <p className="text-[11px] font-medium text-[#17221E]">
                {field.label}
                {field.required ? " *" : ""}
              </p>
              <div className="h-7 rounded border border-[#E0E5E2] bg-[#F7F8FA] px-2 text-[11px] leading-7 text-[#9CA3AF]">
                {field.type}
              </div>
            </div>
          ))}
        {form.hasEmailConsentField ? (
          <div className="flex items-start gap-2 rounded border border-[#E0E5E2] bg-[#F7F8FA] p-2.5">
            <input type="checkbox" readOnly checked className="mt-0.5 accent-[#176B50]" />
            <span className="text-[11px] leading-snug text-[#17221E]">
              {form.emailConsentText}
            </span>
          </div>
        ) : (
          <div className="rounded border border-[#F3D0D0] bg-[#FEF2F2] p-2 text-[11px] text-[#991B1B]">
            Missing email-consent field
          </div>
        )}
        <div className="pt-1">
          <span className="inline-block w-full rounded-md bg-[#176B50] py-1.5 text-center text-xs font-medium text-white">
            {form.submitLabel}
          </span>
        </div>
      </div>
    </div>
  );
}

export function AssetStudio({
  briefId,
  planStatus,
  assets,
  initialAssetId,
  isLaunched,
  onUpdated,
}: AssetStudioProps) {
  const [selectedAssetId, setSelectedAssetId] = useState<string>(
    initialAssetId ?? assets[0]?.id ?? "",
  );

  const activeAsset =
    assets.find((a) => a.id === selectedAssetId) ?? assets[0] ?? null;

  const [draftsByAssetId, setDraftsByAssetId] = useState<
    Record<string, unknown>
  >(() => {
    const map: Record<string, unknown> = {};
    for (const a of assets) {
      if (a.currentVersion) {
        map[a.id] = a.currentVersion.content;
      }
    }
    return map;
  });

  const [busy, setBusy] = useState<
    "generate_all" | "save" | "regenerate" | "approve" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [violations, setViolations] = useState<
    Array<{
      ruleId: string;
      field: string;
      explanation: string;
      suggestedCorrection: string;
    }>
  >([]);
  const [notice, setNotice] = useState<string | null>(null);

  function syncDraftsFromBrief(rawBrief: unknown) {
    const list = (rawBrief as { assets?: SerializedCampaignAsset[] })?.assets;
    if (!Array.isArray(list)) {
      return;
    }
    const next: Record<string, unknown> = {};
    for (const a of list) {
      if (a.currentVersion) {
        next[a.id] = a.currentVersion.content;
      }
    }
    setDraftsByAssetId(next);
    if (list.length > 0 && !list.some((a) => a.id === selectedAssetId)) {
      setSelectedAssetId(list[0].id);
    }
  }

  function updateActiveDraft(nextContent: unknown) {
    if (!activeAsset) {
      return;
    }
    setError(null);
    setNotice(null);
    setDraftsByAssetId((prev) => ({
      ...prev,
      [activeAsset.id]: nextContent,
    }));
  }

  async function handleGenerateAll() {
    setError(null);
    setNotice(null);
    setBusy("generate_all");
    try {
      const res = await fetch(`/api/campaigns/${briefId}/assets/generate`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Failed to generate campaign assets.");
        return;
      }
      syncDraftsFromBrief(data.brief);
      setNotice("Generated ad copy, shared landing page, and registration form.");
      onUpdated(data.brief);
    } catch {
      setError("Network error while generating assets.");
    } finally {
      setBusy(null);
    }
  }

  async function handleSave() {
    if (!activeAsset) {
      return;
    }
    setError(null);
    setNotice(null);
    setBusy("save");
    try {
      const content =
        draftsByAssetId[activeAsset.id] ?? activeAsset.currentVersion?.content;
      const res = await fetch(
        `/api/campaigns/${briefId}/assets/${activeAsset.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Failed to save asset edits.");
        return;
      }
      syncDraftsFromBrief(data.brief);
      setNotice("Saved new asset version. Approval reset to Draft.");
      onUpdated(data.brief);
    } catch {
      setError("Network error while saving asset.");
    } finally {
      setBusy(null);
    }
  }

  async function handleRegenerate() {
    if (!activeAsset) {
      return;
    }
    setError(null);
    setNotice(null);
    setBusy("regenerate");
    try {
      const res = await fetch(
        `/api/campaigns/${briefId}/assets/${activeAsset.id}/regenerate`,
        { method: "POST" },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Failed to regenerate asset.");
        return;
      }
      syncDraftsFromBrief(data.brief);
      const regenerated = (data.brief.assets as SerializedCampaignAsset[]).find(
        (asset) => asset.id === activeAsset.id,
      );
      setNotice(`Regenerated asset using ${versionLabel(regenerated?.currentVersion)}. Approval reset to Draft.`);
      onUpdated(data.brief);
    } catch {
      setError("Network error while regenerating asset.");
    } finally {
      setBusy(null);
    }
  }

  async function handleApprove() {
    if (!activeAsset) {
      return;
    }
    setError(null);
    setViolations([]);
    setNotice(null);
    setBusy("approve");
    try {
      const res = await fetch(
        `/api/campaigns/${briefId}/assets/${activeAsset.id}/approve`,
        { method: "POST" },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Failed to approve asset.");
        if (Array.isArray(data?.error?.details?.violations)) {
          setViolations(data.error.details.violations);
        }
        return;
      }
      syncDraftsFromBrief(data.brief);
      setNotice("Asset approved.");
      onUpdated(data.brief);
    } catch {
      setError("Network error while approving asset.");
    } finally {
      setBusy(null);
    }
  }

  if (planStatus !== "APPROVED") {
    return (
      <div className="rounded-lg border border-[#E0E5E2] bg-white p-8 text-center">
        <p className="text-sm font-semibold text-[#17221E]">
          Campaign Plan Approval Required
        </p>
        <p className="mt-1 text-xs text-[#68736E]">
          Approve your channel mix and budget in the Plan stage before
          generating ad copy, landing page, and registration form assets.
        </p>
      </div>
    );
  }

  if (assets.length === 0 || !activeAsset) {
    return (
      <div className="rounded-lg border border-[#E0E5E2] bg-white p-8 text-center">
        <Sparkles className="mx-auto h-6 w-6 text-[#176B50]" />
        <p className="mt-2 text-sm font-semibold text-[#17221E]">
          Ready to Generate Campaign Assets
        </p>
        <p className="mt-1 text-xs text-[#68736E]">
          Creates channel-specific ad copy for every approved channel, one shared
          landing page, and one shared registration form using the configured
          generation provider (Gemini AI with offline template fallback).
        </p>
        {error ? (
          <p className="mt-3 text-xs text-[#991B1B]">{error}</p>
        ) : null}
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleGenerateAll()}
          className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#176B50] px-4 py-2 text-xs font-medium text-white hover:bg-[#125640] disabled:opacity-60"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>
            {busy === "generate_all"
              ? "Generating Assets..."
              : "Generate Campaign Assets"}
          </span>
        </button>
      </div>
    );
  }

  const draftContent =
    draftsByAssetId[activeAsset.id] ?? activeAsset.currentVersion?.content ?? {};
  const approvedCount = assets.filter((a) => a.status === "APPROVED").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E0E5E2] bg-white px-4 py-2.5">
        <p className="text-xs text-[#68736E]">
          Creative Studio ·{" "}
          <span className="font-mono font-semibold text-[#17221E]">
            {approvedCount} / {assets.length}
          </span>{" "}
          assets approved · Source:{" "}
          <span
            className={`inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium ${
              !activeAsset.currentVersion?.manuallyEdited && activeAsset.currentVersion?.generatorProvider === "LLM"
                ? "bg-[#E6F2ED] text-[#176B50]"
                : "bg-[#F7F8FA] text-[#68736E]"
            }`}
          >
            {versionLabel(activeAsset.currentVersion)}
          </span>
        </p>
        <button
          type="button"
          disabled={busy !== null || isLaunched}
          onClick={() => void handleGenerateAll()}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E0E5E2] bg-white px-2.5 py-1 text-xs font-medium text-[#17221E] hover:bg-[#F7F8FA] disabled:opacity-60"
        >
          <RefreshCw className="h-3.5 w-3.5 text-[#68736E]" />
          <span>
            {busy === "generate_all" ? "Generating..." : "Regenerate All"}
          </span>
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[230px_1fr_340px]">
        {/* Left Pane: Asset Navigation */}
        <aside className="rounded-lg border border-[#E0E5E2] bg-white p-3">
          <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[#68736E]">
            Campaign Assets
          </p>
          <nav aria-label="Asset navigation" className="mt-2 space-y-1">
            {assets.map((asset) => {
              const Icon = getAssetIcon(asset.assetType);
              const isSelected = asset.id === activeAsset.id;
              return (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => {
                    setSelectedAssetId(asset.id);
                    setError(null);
                    setNotice(null);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                    isSelected
                      ? "bg-[#142B26] text-white"
                      : "text-[#17221E] hover:bg-[#F7F8FA]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isSelected ? "text-[#9BB3AC]" : "text-[#68736E]"
                      }`}
                    />
                    <span className="truncate font-medium">{asset.title}</span>
                  </span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      asset.status === "APPROVED"
                        ? isSelected
                          ? "bg-[#176B50] text-white"
                          : "bg-[#E6F2ED] text-[#176B50]"
                        : isSelected
                          ? "bg-white/15 text-white"
                          : "bg-[#F3F4F6] text-[#4B5563]"
                    }`}
                  >
                    v{asset.currentVersion?.versionNumber ?? 1}
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Center Pane: Editor + Actions + Version History */}
        <section className="min-w-0 space-y-4 rounded-lg border border-[#E0E5E2] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E0E5E2] pb-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[#17221E]">
                {activeAsset.title}
              </h3>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  activeAsset.status === "APPROVED"
                    ? "bg-[#E6F2ED] text-[#176B50]"
                    : "bg-[#F3F4F6] text-[#4B5563]"
                }`}
              >
                {activeAsset.status}
              </span>
              <span className="font-mono text-[11px] text-[#68736E]">
                v{activeAsset.currentVersion?.versionNumber ?? 1}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy !== null || isLaunched}
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1 rounded-md border border-[#E0E5E2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#17221E] hover:bg-[#F7F8FA] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5 text-[#68736E]" />
                <span>{busy === "save" ? "Saving..." : "Save"}</span>
              </button>

              <button
                type="button"
                disabled={busy !== null || isLaunched}
                onClick={() => void handleRegenerate()}
                className="inline-flex items-center gap-1 rounded-md border border-[#E0E5E2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#17221E] hover:bg-[#F7F8FA] disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#68736E]" />
                <span>
                  {busy === "regenerate" ? "Regenerating..." : "Regenerate"}
                </span>
              </button>

              <button
                type="button"
                disabled={busy !== null || isLaunched}
                onClick={() => void handleApprove()}
                className="inline-flex items-center gap-1 rounded-md bg-[#176B50] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#125640] disabled:opacity-60"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{busy === "approve" ? "Approving..." : "Approve"}</span>
              </button>
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              className="space-y-2 rounded-md border border-[#F3D0D0] bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#991B1B]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="font-medium">{error}</span>
              </div>
              {violations.length > 0 ? (
                <ul className="space-y-1.5 pl-6">
                  {violations.map((v, i) => (
                    <li key={`${v.ruleId}-${i}`} className="text-[11px]">
                      <span className="font-mono font-semibold">
                        [{v.ruleId}] {v.field}:
                      </span>{" "}
                      {v.explanation} ({v.suggestedCorrection})
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {notice ? (
            <div className="flex items-start gap-2 rounded-md border border-[#B7DFCE] bg-[#E6F2ED] px-3 py-2 text-xs text-[#176B50]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          ) : null}

          {activeAsset.assetType === "AD_COPY" && activeAsset.channel ? (
            (() => {
              const ad = draftContent as GeneratedAdCopyContent;
              const limits = CHANNEL_COPY_LIMITS[activeAsset.channel];
              return (
                <div className="space-y-3.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="ad-headline"
                        className="text-xs font-medium text-[#17221E]"
                      >
                        {activeAsset.channel === "EMAIL"
                          ? "Subject Line"
                          : "Headline"}
                      </label>
                      <CharacterCounter
                        current={(ad.headline ?? "").length}
                        max={limits.headlineMax}
                      />
                    </div>
                    <input
                      id="ad-headline"
                      type="text"
                      disabled={isLaunched}
                      value={ad.headline ?? ""}
                      onChange={(e) =>
                        updateActiveDraft({ ...ad, headline: e.target.value })
                      }
                      className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="ad-description"
                        className="text-xs font-medium text-[#17221E]"
                      >
                        {activeAsset.channel === "EMAIL"
                          ? "Preheader"
                          : "Description"}
                      </label>
                      <CharacterCounter
                        current={(ad.description ?? "").length}
                        max={limits.descriptionMax}
                      />
                    </div>
                    <textarea
                      id="ad-description"
                      rows={2}
                      disabled={isLaunched}
                      value={ad.description ?? ""}
                      onChange={(e) =>
                        updateActiveDraft({ ...ad, description: e.target.value })
                      }
                      className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="ad-primary-text"
                        className="text-xs font-medium text-[#17221E]"
                      >
                        Primary Text
                      </label>
                      <CharacterCounter
                        current={(ad.primaryText ?? "").length}
                        max={limits.primaryTextMax}
                      />
                    </div>
                    <textarea
                      id="ad-primary-text"
                      rows={3}
                      disabled={isLaunched}
                      value={ad.primaryText ?? ""}
                      onChange={(e) =>
                        updateActiveDraft({ ...ad, primaryText: e.target.value })
                      }
                      className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="ad-cta"
                      className="block text-xs font-medium text-[#17221E]"
                    >
                      Call to Action
                    </label>
                    <input
                      id="ad-cta"
                      type="text"
                      disabled={isLaunched}
                      value={ad.cta ?? ""}
                      onChange={(e) =>
                        updateActiveDraft({ ...ad, cta: e.target.value })
                      }
                      className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
                    />
                  </div>
                </div>
              );
            })()
          ) : null}

          {activeAsset.assetType === "LANDING_PAGE" ? (
            (() => {
              const lp = draftContent as GeneratedLandingPageContent;
              return (
                <div className="space-y-3.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="lp-headline"
                        className="text-xs font-medium text-[#17221E]"
                      >
                        Hero Headline
                      </label>
                      <CharacterCounter current={(lp.heroHeadline ?? "").length} />
                    </div>
                    <input
                      id="lp-headline"
                      type="text"
                      disabled={isLaunched}
                      value={lp.heroHeadline ?? ""}
                      onChange={(e) =>
                        updateActiveDraft({ ...lp, heroHeadline: e.target.value })
                      }
                      className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="lp-subheadline"
                      className="block text-xs font-medium text-[#17221E]"
                    >
                      Hero Subheadline
                    </label>
                    <input
                      id="lp-subheadline"
                      type="text"
                      disabled={isLaunched}
                      value={lp.heroSubheadline ?? ""}
                      onChange={(e) =>
                        updateActiveDraft({
                          ...lp,
                          heroSubheadline: e.target.value,
                        })
                      }
                      className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="lp-summary"
                      className="block text-xs font-medium text-[#17221E]"
                    >
                      Event &amp; Program Summary
                    </label>
                    <textarea
                      id="lp-summary"
                      rows={3}
                      disabled={isLaunched}
                      value={lp.eventSummary ?? ""}
                      onChange={(e) =>
                        updateActiveDraft({ ...lp, eventSummary: e.target.value })
                      }
                      className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="lp-benefits"
                      className="block text-xs font-medium text-[#17221E]"
                    >
                      Program Benefits (one per line)
                    </label>
                    <textarea
                      id="lp-benefits"
                      rows={3}
                      disabled={isLaunched}
                      value={(lp.valuePropositions ?? []).join("\n")}
                      onChange={(e) =>
                        updateActiveDraft({
                          ...lp,
                          valuePropositions: e.target.value
                            .split("\n")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label
                        htmlFor="lp-cta"
                        className="block text-xs font-medium text-[#17221E]"
                      >
                        Registration CTA
                      </label>
                      <input
                        id="lp-cta"
                        type="text"
                        disabled={isLaunched}
                        value={lp.ctaLabel ?? ""}
                        onChange={(e) =>
                          updateActiveDraft({ ...lp, ctaLabel: e.target.value })
                        }
                        className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="lp-email"
                        className="block text-xs font-medium text-[#17221E]"
                      >
                        Contact Email
                      </label>
                      <input
                        id="lp-email"
                        type="email"
                        disabled={isLaunched}
                        value={lp.contactEmail ?? ""}
                        onChange={(e) =>
                          updateActiveDraft({ ...lp, contactEmail: e.target.value })
                        }
                        className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 font-mono text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              );
            })()
          ) : null}

          {activeAsset.assetType === "REGISTRATION_FORM" ? (
            (() => {
              const form = draftContent as GeneratedRegistrationFormContent;
              return (
                <div className="space-y-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="form-title"
                      className="block text-xs font-medium text-[#17221E]"
                    >
                      Form Title
                    </label>
                    <input
                      id="form-title"
                      type="text"
                      disabled={isLaunched}
                      value={form.title ?? ""}
                      onChange={(e) =>
                        updateActiveDraft({ ...form, title: e.target.value })
                      }
                      className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
                    />
                  </div>

                  <label className="flex items-center gap-2 rounded-md border border-[#E0E5E2] bg-[#F7F8FA] px-3 py-2 text-xs font-medium text-[#17221E]">
                    <input
                      type="checkbox"
                      disabled={isLaunched}
                      checked={Boolean(form.hasEmailConsentField)}
                      onChange={(e) =>
                        updateActiveDraft({
                          ...form,
                          hasEmailConsentField: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[#176B50]"
                    />
                    <span>Include explicit email-consent field</span>
                  </label>

                  <div className="space-y-1">
                    <label
                      htmlFor="form-consent-text"
                      className="block text-xs font-medium text-[#17221E]"
                    >
                      Email Consent Copy
                    </label>
                    <textarea
                      id="form-consent-text"
                      rows={2}
                      disabled={isLaunched}
                      value={form.emailConsentText ?? ""}
                      onChange={(e) =>
                        updateActiveDraft({
                          ...form,
                          emailConsentText: e.target.value,
                        })
                      }
                      className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="form-submit"
                      className="block text-xs font-medium text-[#17221E]"
                    >
                      Submit Button Label
                    </label>
                    <input
                      id="form-submit"
                      type="text"
                      disabled={isLaunched}
                      value={form.submitLabel ?? ""}
                      onChange={(e) =>
                        updateActiveDraft({
                          ...form,
                          submitLabel: e.target.value,
                        })
                      }
                      className="w-full rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs text-[#17221E] focus:border-[#176B50] focus:outline-none"
                    />
                  </div>
                </div>
              );
            })()
          ) : null}

          {/* Version History */}
          <div className="border-t border-[#E0E5E2] pt-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#68736E]">
              <History className="h-3.5 w-3.5" />
              <span>Version History ({activeAsset.versions.length})</span>
            </div>
            <ul className="mt-2 space-y-1.5">
              {activeAsset.versions.map((ver) => (
                <li
                  key={ver.id}
                  className="flex items-center justify-between rounded border border-[#E0E5E2] bg-[#F7F8FA] px-2.5 py-1.5 text-[11px]"
                >
                  <span className="font-mono font-semibold text-[#17221E]">
                    v{ver.versionNumber}{" "}
                    <span className="font-normal text-[#68736E]">
                      ({versionLabel(ver)})
                    </span>
                  </span>
                  <span className="font-mono text-[#68736E]">
                    {new Date(ver.createdAt).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Right Pane: Realistic Channel Preview */}
        <aside className="space-y-2.5 rounded-lg border border-[#E0E5E2] bg-[#F7F8FA] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#68736E]">
            Live Channel Preview
          </p>
          <AssetPreview
            assetType={activeAsset.assetType}
            channel={activeAsset.channel}
            draftContent={draftContent}
          />
        </aside>
      </div>
    </div>
  );
}
