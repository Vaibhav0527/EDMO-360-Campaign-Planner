"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Plus } from "lucide-react";
import type { WorkflowState } from "@prisma/client";
import {
  WorkflowNav,
  type PlannerStage,
} from "@/components/workspace/WorkflowNav";
import {
  BriefForm,
  buildBriefFormValues,
} from "@/components/planner/BriefForm";
import {
  PlanComparison,
  type SerializedRecommendation,
} from "@/components/planner/PlanComparison";
import {
  AssetStudio,
  type SerializedCampaignAsset,
} from "@/components/planner/AssetStudio";
import { WORKFLOW_STATE_LABELS } from "@/lib/workflow/state-machine";

export interface PlannerBriefSummary {
  id: string;
  institution: string;
  eventType: string;
  program: string;
  title: string;
  dateTime: string;
  timezone: string;
  audience: string;
  registrationGoal: number;
  paidBudget: number;
  workflowState: WorkflowState;
  plan: {
    id: string;
    status: "DRAFT" | "APPROVED";
    totalSelectedBudget: number;
    totalEstimatedRegistrations: number;
    approvedAt: string | null;
  } | null;
  recommendations: SerializedRecommendation[];
  assets: SerializedCampaignAsset[];
}

interface PlannerWorkspaceProps {
  initialBriefs: PlannerBriefSummary[];
  initialBriefId?: string;
}

function serializeApiBrief(raw: unknown): PlannerBriefSummary {
  const b = raw as {
    id: string;
    institution: string;
    eventType: string;
    program: string;
    title: string;
    dateTime: string | Date;
    timezone: string;
    audience: string;
    registrationGoal: number;
    paidBudget: number;
    workflowState: WorkflowState;
    plan?: {
      id: string;
      status: "DRAFT" | "APPROVED";
      totalSelectedBudget: number;
      totalEstimatedRegistrations: number;
      approvedAt: string | Date | null;
    } | null;
    recommendations?: Array<{
      id: string;
      channel: string;
      audience: string;
      reason: string;
      recommendedBudget: number;
      editedBudget: number;
      costPerRegistration: string | number | { toString(): string };
      estimatedRegistrations: number;
      isSelected: boolean;
    }>;
    assets?: Array<{
      id: string;
      assetType: SerializedCampaignAsset["assetType"];
      channel: SerializedCampaignAsset["channel"];
      title: string;
      status: SerializedCampaignAsset["status"];
      currentVersion: {
        id: string;
        versionNumber: number;
        content: unknown;
        generatorProvider: string;
        createdAt: string | Date;
      } | null;
      versions: Array<{
        id: string;
        versionNumber: number;
        content: unknown;
        generatorProvider: string;
        createdAt: string | Date;
      }>;
    }>;
  };

  return {
    id: b.id,
    institution: b.institution,
    eventType: b.eventType,
    program: b.program,
    title: b.title,
    dateTime:
      typeof b.dateTime === "string" ? b.dateTime : b.dateTime.toISOString(),
    timezone: b.timezone ?? "America/New_York",
    audience: b.audience,
    registrationGoal: b.registrationGoal,
    paidBudget: b.paidBudget,
    workflowState: b.workflowState,
    plan: b.plan
      ? {
          id: b.plan.id,
          status: b.plan.status,
          totalSelectedBudget: b.plan.totalSelectedBudget,
          totalEstimatedRegistrations: b.plan.totalEstimatedRegistrations,
          approvedAt: b.plan.approvedAt
            ? typeof b.plan.approvedAt === "string"
              ? b.plan.approvedAt
              : b.plan.approvedAt.toISOString()
            : null,
        }
      : null,
    recommendations: (b.recommendations ?? []).map((r) => ({
      id: r.id,
      channel: r.channel,
      audience: r.audience,
      reason: r.reason,
      recommendedBudget: r.recommendedBudget,
      editedBudget: r.editedBudget,
      costPerRegistration: String(r.costPerRegistration),
      estimatedRegistrations: r.estimatedRegistrations,
      isSelected: r.isSelected,
    })),
    assets: (b.assets ?? []).map((a) => ({
      id: a.id,
      assetType: a.assetType,
      channel: a.channel,
      title: a.title,
      status: a.status,
      currentVersion: a.currentVersion
        ? {
            id: a.currentVersion.id,
            versionNumber: a.currentVersion.versionNumber,
            content: a.currentVersion.content,
            generatorProvider: a.currentVersion.generatorProvider,
            createdAt:
              typeof a.currentVersion.createdAt === "string"
                ? a.currentVersion.createdAt
                : a.currentVersion.createdAt.toISOString(),
          }
        : null,
      versions: (a.versions ?? []).map((v) => ({
        id: v.id,
        versionNumber: v.versionNumber,
        content: v.content,
        generatorProvider: v.generatorProvider,
        createdAt:
          typeof v.createdAt === "string"
            ? v.createdAt
            : v.createdAt.toISOString(),
      })),
    })),
  };
}

export function PlannerWorkspace({
  initialBriefs,
  initialBriefId,
}: PlannerWorkspaceProps) {
  const router = useRouter();
  const [briefs, setBriefs] = useState<PlannerBriefSummary[]>(initialBriefs);
  const [isCreatingNew, setIsCreatingNew] = useState<boolean>(
    initialBriefs.length === 0,
  );
  const [selectedBriefId, setSelectedBriefId] = useState<string>(
    initialBriefId ?? initialBriefs[0]?.id ?? "",
  );
  const [activeStage, setActiveStage] = useState<PlannerStage>("brief");

  const activeBrief = isCreatingNew
    ? null
    : (briefs.find((b) => b.id === selectedBriefId) ?? briefs[0] ?? null);

  function upsertBriefState(rawBrief: unknown) {
    const serialized = serializeApiBrief(rawBrief);
    setBriefs((prev) => {
      const exists = prev.some((b) => b.id === serialized.id);
      if (exists) {
        return prev.map((b) => (b.id === serialized.id ? serialized : b));
      }
      return [serialized, ...prev];
    });
    setIsCreatingNew(false);
    setSelectedBriefId(serialized.id);
    router.replace(`/planner?briefId=${serialized.id}`, { scroll: false });
  }

  function handleSelectBrief(id: string) {
    setIsCreatingNew(false);
    setSelectedBriefId(id);
    router.replace(`/planner?briefId=${id}`, { scroll: false });
  }

  function handleStartNewBrief() {
    setIsCreatingNew(true);
    setActiveStage("brief");
    router.replace("/planner", { scroll: false });
  }

  const completedStages: PlannerStage[] = [];
  if (activeBrief) {
    completedStages.push("brief");
    if (
      activeBrief.plan?.status === "APPROVED" ||
      activeBrief.workflowState === "PLAN_APPROVED" ||
      activeBrief.workflowState === "DRAFTS_IN_REVIEW" ||
      activeBrief.workflowState === "READY_TO_LAUNCH" ||
      activeBrief.workflowState === "LAUNCHED"
    ) {
      completedStages.push("plan");
    }
    if (
      activeBrief.assets.length > 0 &&
      activeBrief.assets.every((a) => a.status === "APPROVED")
    ) {
      completedStages.push("assets");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#17221E]">
            Campaign Planner
          </h1>
          <p className="mt-0.5 text-xs text-[#68736E]">
            {activeBrief
              ? `${activeBrief.institution} · ${WORKFLOW_STATE_LABELS[activeBrief.workflowState]}`
              : "Connected University · New Event Brief"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {briefs.length > 0 ? (
            <div className="flex min-w-0 items-center gap-2 sm:max-w-sm">
              <label
                htmlFor="brief-selector"
                className="shrink-0 text-xs font-medium text-[#68736E]"
              >
                Brief:
              </label>
              <select
                id="brief-selector"
                value={isCreatingNew ? "" : (activeBrief?.id ?? "")}
                onChange={(e) => {
                  if (e.target.value) {
                    handleSelectBrief(e.target.value);
                  }
                }}
                className="min-w-0 w-full truncate rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs font-medium text-[#17221E] focus:border-[#176B50] focus:outline-none"
              >
                {isCreatingNew ? (
                  <option value="">-- New Event Brief --</option>
                ) : null}
                {briefs.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} ({b.program})
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleStartNewBrief}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#E0E5E2] bg-white px-3 py-1.5 text-xs font-medium text-[#17221E] hover:bg-[#F7F8FA]"
          >
            <Plus className="h-3.5 w-3.5 text-[#176B50]" />
            <span>New Brief</span>
          </button>
        </div>
      </div>

      <WorkflowNav
        activeStage={activeStage}
        onSelectStage={setActiveStage}
        completedStages={completedStages}
      />

      {activeStage === "brief" ? (
        <BriefForm
          key={activeBrief?.id ?? "new-brief"}
          briefId={activeBrief?.id ?? null}
          initialValues={buildBriefFormValues(activeBrief ?? undefined)}
          isPlanApproved={activeBrief?.plan?.status === "APPROVED"}
          isLaunched={activeBrief?.workflowState === "LAUNCHED"}
          onSaved={(savedBrief, goToPlan) => {
            upsertBriefState(savedBrief);
            if (goToPlan) {
              setActiveStage("plan");
            }
          }}
        />
      ) : null}

      {activeStage === "plan" ? (
        activeBrief ? (
          <PlanComparison
            key={activeBrief.id}
            briefId={activeBrief.id}
            paidBudget={activeBrief.paidBudget}
            registrationGoal={activeBrief.registrationGoal}
            recommendations={activeBrief.recommendations}
            planStatus={activeBrief.plan?.status ?? null}
            planApprovedAt={activeBrief.plan?.approvedAt ?? null}
            isLaunched={activeBrief.workflowState === "LAUNCHED"}
            onUpdated={(updatedBrief) => upsertBriefState(updatedBrief)}
          />
        ) : (
          <div className="rounded-lg border border-[#E0E5E2] bg-white p-6 text-xs text-[#68736E]">
            Save an event brief first before reviewing campaign recommendations.
          </div>
        )
      ) : null}

      {activeStage === "assets" ? (
        activeBrief ? (
          <AssetStudio
            key={activeBrief.id}
            briefId={activeBrief.id}
            planStatus={activeBrief.plan?.status ?? null}
            assets={activeBrief.assets}
            isLaunched={activeBrief.workflowState === "LAUNCHED"}
            onUpdated={(updatedBrief) => upsertBriefState(updatedBrief)}
          />
        ) : (
          <div className="rounded-lg border border-[#E0E5E2] bg-white p-6 text-xs text-[#68736E]">
            Save an event brief and approve a plan before generating assets.
          </div>
        )
      ) : null}

      {activeStage === "review" || activeStage === "launch" ? (
        <section className="rounded-lg border border-[#E0E5E2] bg-white p-6">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#176B50]" />
            <div>
              <h2 className="text-sm font-semibold text-[#17221E] capitalize">
                {activeStage} Stage Ready for Next Phase
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#68736E]">
                Server-enforced compliance checks and simulated campaign launch
                will be wired into this stage in the upcoming steps.
              </p>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
