import { claimBrief, retireAssets, requireCurrentAssets } from "./asset-lifecycle";
import { randomUUID } from "node:crypto";
import {
  ApprovalAction,
  ApprovalEntityType,
  AssetStatus,
  AssetType,
  CampaignChannel,
  PlanStatus,
  Prisma,
  WorkflowState,
} from "@prisma/client";
import type { AuthenticatedUser } from "@/lib/auth/roles";
import { prisma } from "@/lib/db/prisma";
import {
  ConflictError,
  ComplianceBlockedError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import { evaluateAssetCompliance } from "@/lib/services/compliance.service";
import {
  generateWithFallback,
  type BriefContext,
} from "@/lib/providers/text-generator";
import { recordAuditLog } from "@/lib/repositories/audit.repository";
import { findEventBriefById } from "@/lib/repositories/brief.repository";
import {
  adCopyContentSchema,
  landingPageContentSchema,
  registrationFormContentSchema,
} from "@/lib/validation/asset.schema";
import { assertValidWorkflowTransition } from "@/lib/workflow/state-machine";

const TX_OPTIONS = {
  maxWait: 15000,
  timeout: 45000,
};

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const current = nextIndex++;
      results[current] = await fn(items[current]);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

function toBriefContext(brief: {
  institution: string;
  eventType: string;
  program: string;
  title: string;
  dateTime: Date;
  timezone: string;
  audience: string;
  registrationGoal: number;
  paidBudget: number;
}): BriefContext {
  return {
    institution: brief.institution,
    eventType: brief.eventType,
    program: brief.program,
    title: brief.title,
    dateTime: brief.dateTime,
    timezone: brief.timezone,
    audience: brief.audience,
    registrationGoal: brief.registrationGoal,
    paidBudget: brief.paidBudget,
  };
}

function validateAssetContent(assetType: AssetType, rawContent: unknown) {
  switch (assetType) {
    case AssetType.AD_COPY:
      return adCopyContentSchema.parse(rawContent);
    case AssetType.LANDING_PAGE:
      return landingPageContentSchema.parse(rawContent);
    case AssetType.REGISTRATION_FORM:
      return registrationFormContentSchema.parse(rawContent);
  }
}

export async function generateAssetsForApprovedPlan(
  user: AuthenticatedUser,
  briefId: string,
) {
  const brief = await findEventBriefById(briefId, prisma, true);
  if (!brief) {
    throw new NotFoundError("Event brief not found", { briefId });
  }

  if (brief.workflowState === WorkflowState.LAUNCHED) {
    throw new ConflictError("Cannot generate assets for a launched campaign");
  }

  if (!brief.plan || brief.plan.status !== PlanStatus.APPROVED) {
    throw new ValidationError(
      "Approve the campaign plan before generating creative assets",
    );
  }

  const approvedChannels = brief.plan.selections.map((s) => s.channel);
  if (approvedChannels.length === 0) {
    throw new ValidationError(
      "Approved plan must include at least one selected channel",
    );
  }

  if (brief.workflowState !== WorkflowState.DRAFTS_IN_REVIEW) {
    assertValidWorkflowTransition(
      brief.workflowState,
      WorkflowState.DRAFTS_IN_REVIEW,
    );
  }

  const context = toBriefContext(brief);
  const { provider, usedFallback, providerLabel, result } =
    await generateWithFallback(async (generator) => {
      type AssetGenTask =
        | { kind: "AD_COPY"; channel: CampaignChannel }
        | { kind: "LANDING_PAGE" }
        | { kind: "REGISTRATION_FORM" };

      const tasks: AssetGenTask[] = [
        ...approvedChannels.map(
          (channel): AssetGenTask => ({ kind: "AD_COPY", channel }),
        ),
        { kind: "LANDING_PAGE" },
        { kind: "REGISTRATION_FORM" },
      ];

      const taskResults = await mapWithConcurrency(tasks, 3, async (task) => {
        if (task.kind === "AD_COPY") {
          return {
            kind: "AD_COPY" as const,
            channel: task.channel,
            content: await generator.generateAdCopy(context, task.channel),
          };
        }
        if (task.kind === "LANDING_PAGE") {
          return {
            kind: "LANDING_PAGE" as const,
            content: await generator.generateLandingPage(context),
          };
        }
        return {
          kind: "REGISTRATION_FORM" as const,
          content: await generator.generateRegistrationForm(context),
        };
      });

      const generatedAdCopies = taskResults
        .filter((r) => r.kind === "AD_COPY")
        .map((r) => ({ channel: r.channel, content: r.content }));
      const landingPageContent = taskResults.find(
        (r) => r.kind === "LANDING_PAGE",
      )!.content;
      const registrationFormContent = taskResults.find(
        (r) => r.kind === "REGISTRATION_FORM",
      )!.content;

      return { generatedAdCopies, landingPageContent, registrationFormContent };
    });
  const { generatedAdCopies, landingPageContent, registrationFormContent } = result;

  const desiredAssets: Array<{
    assetType: AssetType;
    channel: CampaignChannel | null;
    title: string;
    content: Prisma.InputJsonValue;
  }> = [
    ...generatedAdCopies.map((item) => ({
      assetType: AssetType.AD_COPY,
      channel: item.channel,
      title: `${item.channel} Ad Copy`,
      content: item.content as unknown as Prisma.InputJsonValue,
    })),
    {
      assetType: AssetType.LANDING_PAGE,
      channel: null,
      title: "Shared Landing Page",
      content: landingPageContent as unknown as Prisma.InputJsonValue,
    },
    {
      assetType: AssetType.REGISTRATION_FORM,
      channel: null,
      title: "Shared Registration Form",
      content: registrationFormContent as unknown as Prisma.InputJsonValue,
    },
  ];

  const existingByKey = new Map(
    brief.assets.map((a) => [`${a.assetType}:${a.channel ?? "NONE"}`, a]),
  );

  const newAssets: Prisma.CampaignAssetCreateManyInput[] = [];
  const newVersions: Prisma.AssetVersionCreateManyInput[] = [];
  const assetCurrentVersionUpdates: Array<{
    assetId: string;
    versionId: string;
  }> = [];

  for (const desired of desiredAssets) {
    const existingAsset = existingByKey.get(
      `${desired.assetType}:${desired.channel ?? "NONE"}`,
    );

    if (existingAsset) {
      const nextVersion = (existingAsset.versions[0]?.versionNumber ?? 0) + 1;
      const versionId = randomUUID();
      const compliance = evaluateAssetCompliance({
        assetId: existingAsset.id,
        assetType: desired.assetType,
        channel: desired.channel,
        content: desired.content,
      });
      newVersions.push({
        id: versionId,
        assetId: existingAsset.id,
        versionNumber: nextVersion,
        content: desired.content,
        generatorProvider: provider.providerType,
        compliancePassed: compliance.passed,
        complianceErrors: compliance.violations as unknown as Prisma.InputJsonValue,
        createdById: user.id,
      });
      assetCurrentVersionUpdates.push({
        assetId: existingAsset.id,
        versionId,
      });
    } else {
      const assetId = randomUUID();
      const versionId = randomUUID();
      const compliance = evaluateAssetCompliance({
        assetId,
        assetType: desired.assetType,
        channel: desired.channel,
        content: desired.content,
      });
      newAssets.push({
        id: assetId,
        briefId,
        assetType: desired.assetType,
        channel: desired.channel,
        title: desired.title,
        status: compliance.passed ? AssetStatus.DRAFT : AssetStatus.BLOCKED,
      });
      newVersions.push({
        id: versionId,
        assetId,
        versionNumber: 1,
        content: desired.content,
        generatorProvider: provider.providerType,
        compliancePassed: compliance.passed,
        complianceErrors: compliance.violations as unknown as Prisma.InputJsonValue,
        createdById: user.id,
      });
      assetCurrentVersionUpdates.push({ assetId, versionId });
    }
  }

  await prisma.$transaction(async (tx) => {
    await claimBrief(tx, brief);
    await retireAssets(tx, brief, user.id);
    if (newAssets.length) await tx.campaignAsset.createMany({ data: newAssets });
    if (newVersions.length) await tx.assetVersion.createMany({ data: newVersions });
    for (const item of assetCurrentVersionUpdates) {
      await tx.campaignAsset.update({
        where: { id: item.assetId },
        data: { status: AssetStatus.DRAFT, currentVersionId: item.versionId },
      });
    }
    await tx.eventBrief.update({
      where: { id: briefId },
      data: { workflowState: WorkflowState.DRAFTS_IN_REVIEW },
    });
    await tx.auditLog.create({
      data: {
        briefId,
        userId: user.id,
        userEmail: user.email,
        userRole: user.role,
        action: "ASSETS_GENERATED",
        entityType: "EventBrief",
        entityId: briefId,
        details: {
          provider: provider.providerType,
          providerLabel,
          usedFallback,
          channels: approvedChannels,
          assetCount: desiredAssets.length,
        },
      },
    });
  }, TX_OPTIONS);

  return findEventBriefById(briefId);
}

export async function updateAssetContent(
  user: AuthenticatedUser,
  briefId: string,
  assetId: string,
  rawContent: unknown,
) {
  const brief = await findEventBriefById(briefId);
  if (!brief) {
    throw new NotFoundError("Event brief not found", { briefId });
  }
  if (brief.workflowState === WorkflowState.LAUNCHED) {
    throw new ConflictError("Cannot edit assets of a launched campaign");
  }

  requireCurrentAssets(brief);
  const asset = brief.assets.find((a) => a.id === assetId);
  if (!asset) {
    throw new NotFoundError("Campaign asset not found", { assetId });
  }

  const validatedContent = validateAssetContent(asset.assetType, rawContent);
  const compliance = evaluateAssetCompliance({
    assetId: asset.id,
    assetType: asset.assetType,
    channel: asset.channel,
    content: validatedContent,
  });
  const nextVersion = (asset.versions[0]?.versionNumber ?? 0) + 1;
  const wasApproved = asset.status === AssetStatus.APPROVED;
  const nextAssetStatus = compliance.passed
    ? AssetStatus.DRAFT
    : AssetStatus.BLOCKED;

  await prisma.$transaction(async (tx) => {
    await claimBrief(tx, brief);
    const version = await tx.assetVersion.create({
      data: {
        assetId: asset.id,
        versionNumber: nextVersion,
        content: validatedContent as unknown as Prisma.InputJsonValue,
        generatorProvider:
          asset.currentVersion?.generatorProvider ?? "TEMPLATE",
        compliancePassed: compliance.passed,
        complianceErrors: compliance.violations as unknown as Prisma.InputJsonValue,
        createdById: user.id,
      },
    });

    await tx.campaignAsset.update({
      where: { id: asset.id },
      data: {
        status: nextAssetStatus,
        currentVersionId: version.id,
      },
    });

    if (wasApproved) {
      await tx.approvalRecord.create({
        data: {
          entityType: ApprovalEntityType.ASSET,
          entityId: asset.id,
          action: ApprovalAction.REVOKE,
          reason: "Asset edited after approval",
          approvedById: user.id,
        },
      });
    }

    if (brief.workflowState === WorkflowState.READY_TO_LAUNCH) {
      await tx.eventBrief.update({
        where: { id: briefId },
        data: { workflowState: WorkflowState.DRAFTS_IN_REVIEW },
      });
    }

    await recordAuditLog(
      {
        briefId,
        userId: user.id,
        userEmail: user.email,
        userRole: user.role,
        action: "ASSET_EDITED",
        entityType: "CampaignAsset",
        entityId: asset.id,
        details: {
          title: asset.title,
          versionNumber: nextVersion,
          approvalRevoked: wasApproved,
        },
      },
      tx,
    );
  }, TX_OPTIONS);

  return findEventBriefById(briefId);
}

export async function regenerateAsset(
  user: AuthenticatedUser,
  briefId: string,
  assetId: string,
) {
  const brief = await findEventBriefById(briefId);
  if (!brief) {
    throw new NotFoundError("Event brief not found", { briefId });
  }
  if (brief.workflowState === WorkflowState.LAUNCHED) {
    throw new ConflictError("Cannot regenerate assets of a launched campaign");
  }

  requireCurrentAssets(brief);
  const asset = brief.assets.find((a) => a.id === assetId);
  if (!asset) {
    throw new NotFoundError("Campaign asset not found", { assetId });
  }

  const context = toBriefContext(brief);
  const {
    provider,
    usedFallback,
    providerLabel,
    result: generatedContent,
  } = await generateWithFallback<unknown>(
    (generator) => {
      if (asset.assetType === AssetType.AD_COPY && asset.channel) {
        return generator.generateAdCopy(context, asset.channel);
      }
      return asset.assetType === AssetType.LANDING_PAGE
        ? generator.generateLandingPage(context)
        : generator.generateRegistrationForm(context);
    },
  );

  const compliance = evaluateAssetCompliance({
    assetId: asset.id,
    assetType: asset.assetType,
    channel: asset.channel,
    content: generatedContent,
  });
  const nextVersion = (asset.versions[0]?.versionNumber ?? 0) + 1;
  const wasApproved = asset.status === AssetStatus.APPROVED;
  const nextAssetStatus = compliance.passed
    ? AssetStatus.DRAFT
    : AssetStatus.BLOCKED;

  await prisma.$transaction(async (tx) => {
    await claimBrief(tx, brief);
    const version = await tx.assetVersion.create({
      data: {
        assetId: asset.id,
        versionNumber: nextVersion,
        content: generatedContent as Prisma.InputJsonValue,
        generatorProvider: provider.providerType,
        compliancePassed: compliance.passed,
        complianceErrors: compliance.violations as unknown as Prisma.InputJsonValue,
        createdById: user.id,
      },
    });

    await tx.campaignAsset.update({
      where: { id: asset.id },
      data: {
        status: nextAssetStatus,
        currentVersionId: version.id,
      },
    });

    if (wasApproved) {
      await tx.approvalRecord.create({
        data: {
          entityType: ApprovalEntityType.ASSET,
          entityId: asset.id,
          action: ApprovalAction.REVOKE,
          reason: "Asset regenerated after approval",
          approvedById: user.id,
        },
      });
    }

    if (brief.workflowState === WorkflowState.READY_TO_LAUNCH) {
      await tx.eventBrief.update({
        where: { id: briefId },
        data: { workflowState: WorkflowState.DRAFTS_IN_REVIEW },
      });
    }

    await recordAuditLog(
      {
        briefId,
        userId: user.id,
        userEmail: user.email,
        userRole: user.role,
        action: "ASSET_REGENERATED",
        entityType: "CampaignAsset",
        entityId: asset.id,
        details: {
          title: asset.title,
          versionNumber: nextVersion,
          provider: provider.providerType,
          providerLabel,
          usedFallback,
          approvalRevoked: wasApproved,
        },
      },
      tx,
    );
  }, TX_OPTIONS);

  return findEventBriefById(briefId);
}

export async function approveAsset(
  user: AuthenticatedUser,
  briefId: string,
  assetId: string,
) {
  const brief = await findEventBriefById(briefId);
  if (!brief) {
    throw new NotFoundError("Event brief not found", { briefId });
  }
  if (brief.workflowState === WorkflowState.LAUNCHED) {
    throw new ConflictError("Campaign is already launched");
  }

  requireCurrentAssets(brief);
  if (!brief.plan || brief.plan.status !== PlanStatus.APPROVED) {
    throw new ValidationError(
      "Campaign plan must be approved before approving assets",
    );
  }
  const asset = brief.assets.find((a) => a.id === assetId);
  if (!asset || !asset.currentVersion) {
    throw new NotFoundError("Campaign asset or current version not found", {
      assetId,
    });
  }

  const compliance = evaluateAssetCompliance({
    assetId: asset.id,
    assetType: asset.assetType,
    channel: asset.channel,
    content: asset.currentVersion.content,
  });

  if (!compliance.passed) {
    await prisma.$transaction(async (tx) => {
      await claimBrief(tx, brief);
      await tx.assetVersion.update({
        where: { id: asset.currentVersion!.id },
        data: {
          compliancePassed: false,
          complianceErrors:
            compliance.violations as unknown as Prisma.InputJsonValue,
        },
      });
      await tx.campaignAsset.update({
        where: { id: asset.id },
        data: { status: AssetStatus.BLOCKED },
      });
      await tx.approvalRecord.create({
        data: {
          entityType: ApprovalEntityType.ASSET,
          entityId: asset.id,
          action: ApprovalAction.REJECT,
          reason: `${compliance.violations.length} compliance violation(s)`,
          approvedById: user.id,
        },
      });
      await recordAuditLog(
        {
          briefId,
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          action: "ASSET_APPROVAL_BLOCKED",
          entityType: "CampaignAsset",
          entityId: asset.id,
          details: {
            title: asset.title,
            violations:
              compliance.violations as unknown as Prisma.InputJsonValue,
          },
        },
        tx,
      );
    }, TX_OPTIONS);

    throw new ComplianceBlockedError(compliance.violations);
  }

  const otherAssetsApproved = brief.assets
    .filter((a) => a.id !== assetId)
    .every((a) => a.status === AssetStatus.APPROVED);
  const nextBriefState = otherAssetsApproved
    ? WorkflowState.READY_TO_LAUNCH
    : WorkflowState.DRAFTS_IN_REVIEW;

  await prisma.$transaction(async (tx) => {
    await claimBrief(tx, brief);
    await tx.assetVersion.update({
      where: { id: asset.currentVersion!.id },
      data: {
        compliancePassed: true,
        complianceErrors: [],
      },
    });
    await tx.campaignAsset.update({
      where: { id: asset.id },
      data: { status: AssetStatus.APPROVED },
    });

    await tx.approvalRecord.create({
      data: {
        entityType: ApprovalEntityType.ASSET,
        entityId: asset.id,
        action: ApprovalAction.APPROVE,
        approvedById: user.id,
      },
    });

    if (nextBriefState !== brief.workflowState) {
      await tx.eventBrief.update({
        where: { id: briefId },
        data: { workflowState: nextBriefState },
      });
    }

    await recordAuditLog(
      {
        briefId,
        userId: user.id,
        userEmail: user.email,
        userRole: user.role,
        action: "ASSET_APPROVED",
        entityType: "CampaignAsset",
        entityId: asset.id,
        details: {
          title: asset.title,
          versionNumber: asset.currentVersion?.versionNumber,
          briefState: nextBriefState,
        },
      },
      tx,
    );
  }, TX_OPTIONS);

  return findEventBriefById(briefId);
}
