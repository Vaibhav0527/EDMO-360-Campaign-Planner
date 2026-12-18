import {
  ApprovalAction,
  ApprovalEntityType,
  AssetStatus,
  AssetType,
  LaunchStatus,
  PlanStatus,
  Prisma,
  WorkflowState,
} from "@prisma/client";
import type { AuthenticatedUser } from "@/lib/auth/roles";
import { prisma } from "@/lib/db/prisma";
import {
  ComplianceBlockedError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import { findEventBriefById } from "@/lib/repositories/brief.repository";
import {
  evaluateAssetCompliance,
  type ComplianceViolation,
} from "@/lib/services/compliance.service";
import { assertValidWorkflowTransition } from "@/lib/workflow/state-machine";

const TX_OPTIONS = {
  maxWait: 10000,
  timeout: 20000,
};

export interface LaunchReadinessReport {
  ready: boolean;
  planApproved: boolean;
  allRequiredAssetsPresent: boolean;
  allAssetsApproved: boolean;
  compliancePassed: boolean;
  missingAssets: string[];
  unapprovedAssetIds: string[];
  violations: ComplianceViolation[];
}

export function evaluateLaunchReadiness(brief: {
  workflowState: WorkflowState;
  plan: {
    status: PlanStatus;
    selections: Array<{ channel: string }>;
  } | null;
  assets: Array<{
    id: string;
    assetType: AssetType;
    channel: string | null;
    title: string;
    status: AssetStatus;
    currentVersion: {
      id: string;
      versionNumber: number;
      content: unknown;
    } | null;
  }>;
}): LaunchReadinessReport {
  const planApproved = brief.plan?.status === PlanStatus.APPROVED;
  const approvedChannels = brief.plan?.selections.map((s) => s.channel) ?? [];

  const missingAssets: string[] = [];
  for (const ch of approvedChannels) {
    if (
      !brief.assets.some(
        (a) => a.assetType === AssetType.AD_COPY && a.channel === ch,
      )
    ) {
      missingAssets.push(`${ch} Ad Copy`);
    }
  }
  if (!brief.assets.some((a) => a.assetType === AssetType.LANDING_PAGE)) {
    missingAssets.push("Shared Landing Page");
  }
  if (!brief.assets.some((a) => a.assetType === AssetType.REGISTRATION_FORM)) {
    missingAssets.push("Shared Registration Form");
  }

  const allRequiredAssetsPresent =
    planApproved && missingAssets.length === 0 && brief.assets.length > 0;

  const unapprovedAssetIds: string[] = [];
  const violations: ComplianceViolation[] = [];

  for (const asset of brief.assets) {
    if (asset.status !== AssetStatus.APPROVED) {
      unapprovedAssetIds.push(asset.id);
    }
    if (!asset.currentVersion) {
      violations.push({
        ruleId: "MISSING_ASSET_VERSION",
        assetId: asset.id,
        field: "currentVersion",
        severity: "ERROR",
        explanation: `${asset.title} has no saved version.`,
        suggestedCorrection: "Save or regenerate the asset before approval.",
      });
      continue;
    }

    const evalResult = evaluateAssetCompliance({
      assetId: asset.id,
      assetType: asset.assetType,
      channel: asset.channel as never,
      content: asset.currentVersion.content,
    });
    if (!evalResult.passed) {
      violations.push(...evalResult.violations);
    }
  }

  const allAssetsApproved =
    allRequiredAssetsPresent && unapprovedAssetIds.length === 0;
  const compliancePassed = violations.length === 0;

  return {
    ready:
      planApproved &&
      allRequiredAssetsPresent &&
      allAssetsApproved &&
      compliancePassed,
    planApproved,
    allRequiredAssetsPresent,
    allAssetsApproved,
    compliancePassed,
    missingAssets,
    unapprovedAssetIds,
    violations,
  };
}

export async function launchCampaign(
  user: AuthenticatedUser,
  briefId: string,
): Promise<{
  brief: Awaited<ReturnType<typeof findEventBriefById>>;
  alreadyLaunched: boolean;
}> {
  let alreadyLaunched = false;

  try {
    await prisma.$transaction(async (tx) => {
      const brief = await findEventBriefById(briefId, tx);
      if (!brief) {
        throw new NotFoundError("Event brief not found", { briefId });
      }

      if (brief.workflowState === WorkflowState.LAUNCHED && brief.launchRecord) {
        alreadyLaunched = true;
        return;
      }

      // Optimistic concurrency guard: ensure brief was not modified since read
      const claimed = await tx.eventBrief.updateMany({
        where: { id: briefId, updatedAt: brief.updatedAt },
        data: { updatedAt: new Date() },
      });
      if (claimed.count === 0) {
        throw new ConflictError(
          "Campaign state changed concurrently. Refresh and retry launch.",
        );
      }

      const readiness = evaluateLaunchReadiness(brief);
      if (!readiness.planApproved) {
        throw new ValidationError("Campaign plan must be approved before launch");
      }
      if (!readiness.allRequiredAssetsPresent) {
        throw new ValidationError(
          `Missing required assets: ${readiness.missingAssets.join(", ")}`,
        );
      }
      if (!readiness.compliancePassed) {
        throw new ComplianceBlockedError(readiness.violations);
      }
      if (!readiness.allAssetsApproved) {
        throw new ValidationError(
          "Every required campaign asset must be approved before launch",
          { unapprovedAssetIds: readiness.unapprovedAssetIds },
        );
      }

      assertValidWorkflowTransition(brief.workflowState, WorkflowState.LAUNCHED);

      const launchedAtIso = new Date().toISOString();
      const summary = {
        simulatedOnly: true,
        institution: brief.institution,
        program: brief.program,
        title: brief.title,
        channels: brief.plan!.selections.map((s) => ({
          channel: s.channel,
          allocatedBudget: s.allocatedBudget,
          estimatedRegistrations: s.estimatedRegistrations,
        })),
        assets: brief.assets.map((a) => ({
          id: a.id,
          title: a.title,
          assetType: a.assetType,
          channel: a.channel,
          versionNumber: a.currentVersion?.versionNumber ?? 1,
        })),
        totalBudget: brief.plan!.totalSelectedBudget,
        totalEstimatedRegistrations: brief.plan!.totalEstimatedRegistrations,
        assetCount: brief.assets.length,
        launchedAt: launchedAtIso,
      };

      await tx.launchRecord.create({
        data: {
          briefId,
          planId: brief.plan!.id,
          launchedById: user.id,
          status: LaunchStatus.SIMULATED_LIVE,
          summary: summary as unknown as Prisma.InputJsonValue,
        },
      });
      await tx.eventBrief.update({
        where: { id: briefId },
        data: { workflowState: WorkflowState.LAUNCHED },
      });
      await tx.approvalRecord.create({
        data: {
          entityType: ApprovalEntityType.LAUNCH,
          entityId: briefId,
          action: ApprovalAction.APPROVE,
          approvedById: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          briefId,
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          action: "CAMPAIGN_LAUNCHED",
          entityType: "EventBrief",
          entityId: briefId,
          details: summary as unknown as Prisma.InputJsonValue,
        },
      });
    }, TX_OPTIONS);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const existingBrief = await findEventBriefById(briefId);
      return { brief: existingBrief, alreadyLaunched: true };
    }
    throw error;
  }

  return {
    brief: await findEventBriefById(briefId),
    alreadyLaunched,
  };
}
