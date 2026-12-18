import { claimBrief, retireAssets } from "./asset-lifecycle";
import {
  ApprovalAction,
  ApprovalEntityType,
  PlanStatus,
  Prisma,
  WorkflowState,
} from "@prisma/client";
import type { AuthenticatedUser } from "@/lib/auth/roles";
import { prisma } from "@/lib/db/prisma";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import { recordAuditLog } from "@/lib/repositories/audit.repository";
import { findEventBriefById } from "@/lib/repositories/brief.repository";
import {
  computeEstimatedRegistrations,
  generateEnhancedRecommendations,
} from "@/lib/services/recommendation-engine";
import {
  approvePlanSchema,
  createBriefSchema,
  saveRecommendationsSchema,
  updateBriefSchema,
} from "@/lib/validation/brief.schema";
import { assertValidWorkflowTransition } from "@/lib/workflow/state-machine";

const TX_OPTIONS = {
  maxWait: 10000,
  timeout: 20000,
};

async function getBriefOrThrow(briefId: string) {
  const brief = await findEventBriefById(briefId);
  if (!brief) {
    throw new NotFoundError("Event brief not found", { briefId });
  }
  return brief;
}

export async function createEventBrief(
  user: AuthenticatedUser,
  rawInput: unknown,
  options: { generateRecommendations?: boolean } = {},
) {
  const input = createBriefSchema.parse(rawInput);
  const enhanced = options.generateRecommendations
    ? await generateEnhancedRecommendations(input)
    : null;
  const generated = enhanced?.recommendations ?? [];

  const createdId = await prisma.$transaction(async (tx) => {
    const brief = await tx.eventBrief.create({
      data: {
        institution: "Connected University",
        eventType: input.eventType,
        program: input.program,
        title: input.title,
        dateTime: input.dateTime,
        timezone: input.timezone,
        audience: input.audience,
        registrationGoal: input.registrationGoal,
        paidBudget: input.paidBudget,
        workflowState: options.generateRecommendations
          ? WorkflowState.RECOMMENDATIONS_READY
          : WorkflowState.BRIEF_DRAFT,
        createdById: user.id,
        ...(generated.length > 0
          ? {
              recommendations: {
                create: generated.map((item) => ({
                  channel: item.channel,
                  audience: item.audience,
                  reason: item.reason,
                  recommendedBudget: item.recommendedBudget,
                  editedBudget: item.editedBudget,
                  costPerRegistration: item.costPerRegistration,
                  estimatedRegistrations: item.estimatedRegistrations,
                  isSelected: item.isSelected,
                })),
              },
            }
          : {}),
      },
    });

    await recordAuditLog(
      {
        briefId: brief.id,
        userId: user.id,
        userEmail: user.email,
        userRole: user.role,
        action: options.generateRecommendations
          ? "BRIEF_CREATED_AND_RECOMMENDATIONS_GENERATED"
          : "BRIEF_CREATED",
        entityType: "EventBrief",
        entityId: brief.id,
        details: {
          title: brief.title,
          program: brief.program,
          paidBudget: brief.paidBudget,
          registrationGoal: brief.registrationGoal,
          timezone: brief.timezone,
          channelCount: generated.length,
          recommendationProvider: enhanced?.providerLabel ?? null,
          usedFallback: enhanced?.usedFallback ?? false,
        },
      },
      tx,
    );

    return brief.id;
  }, TX_OPTIONS);

  return findEventBriefById(createdId);
}

export async function updateEventBrief(
  user: AuthenticatedUser,
  briefId: string,
  rawInput: unknown,
) {
  const input = updateBriefSchema.parse(rawInput);
  const existing = await getBriefOrThrow(briefId);

  if (existing.workflowState === WorkflowState.LAUNCHED) {
    throw new ConflictError("Launched campaigns cannot be edited");
  }

  const hasMaterialChange =
    (input.eventType !== undefined && input.eventType !== existing.eventType) ||
    (input.program !== undefined && input.program !== existing.program) ||
    (input.title !== undefined && input.title !== existing.title) ||
    (input.dateTime !== undefined &&
      input.dateTime.getTime() !== existing.dateTime.getTime()) ||
    (input.timezone !== undefined && input.timezone !== existing.timezone) ||
    (input.audience !== undefined && input.audience !== existing.audience) ||
    (input.registrationGoal !== undefined &&
      input.registrationGoal !== existing.registrationGoal) ||
    (input.paidBudget !== undefined && input.paidBudget !== existing.paidBudget);

  const shouldRevokePlan =
    hasMaterialChange &&
    (existing.plan?.status === PlanStatus.APPROVED ||
      existing.workflowState === WorkflowState.PLAN_APPROVED ||
      existing.workflowState === WorkflowState.DRAFTS_IN_REVIEW ||
      existing.workflowState === WorkflowState.READY_TO_LAUNCH);

  const nextWorkflowState = shouldRevokePlan
    ? existing.recommendations.length > 0
      ? WorkflowState.RECOMMENDATIONS_READY
      : WorkflowState.BRIEF_DRAFT
    : existing.workflowState;

  if (nextWorkflowState !== existing.workflowState) {
    assertValidWorkflowTransition(existing.workflowState, nextWorkflowState);
  }

  await prisma.$transaction(async (tx) => {
    await claimBrief(tx, existing);
    if (hasMaterialChange) await retireAssets(tx, existing, user.id);
    await tx.eventBrief.update({
      where: { id: briefId },
      data: {
        eventType: input.eventType,
        program: input.program,
        title: input.title,
        dateTime: input.dateTime,
        timezone: input.timezone,
        audience: input.audience,
        registrationGoal: input.registrationGoal,
        paidBudget: input.paidBudget,
        workflowState: nextWorkflowState,
      },
    });

    if (shouldRevokePlan && existing.plan) {
      await tx.campaignPlan.update({
        where: { id: existing.plan.id },
        data: {
          status: PlanStatus.DRAFT,
          approvedById: null,
          approvedAt: null,
        },
      });

      await tx.campaignPlanSelection.deleteMany({
        where: { planId: existing.plan.id },
      });

      await tx.approvalRecord.create({
        data: {
          entityType: ApprovalEntityType.PLAN,
          entityId: existing.plan.id,
          action: ApprovalAction.REVOKE,
          reason: "Event brief updated after plan approval",
          approvedById: user.id,
        },
      });

      await recordAuditLog(
        {
          briefId,
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          action: "PLAN_APPROVAL_REVOKED",
          entityType: "CampaignPlan",
          entityId: existing.plan.id,
          details: { reason: "Brief modified after plan approval" },
        },
        tx,
      );
    }

    await recordAuditLog(
      {
        briefId,
        userId: user.id,
        userEmail: user.email,
        userRole: user.role,
        action: "BRIEF_UPDATED",
        entityType: "EventBrief",
        entityId: briefId,
        details: input as Prisma.InputJsonValue,
      },
      tx,
    );
  }, TX_OPTIONS);

  return findEventBriefById(briefId);
}

export async function generateRecommendationsForBrief(
  user: AuthenticatedUser,
  briefId: string,
) {
  const existing = await getBriefOrThrow(briefId);

  if (existing.workflowState === WorkflowState.LAUNCHED) {
    throw new ConflictError(
      "Cannot regenerate recommendations for a launched campaign",
    );
  }

  assertValidWorkflowTransition(
    existing.workflowState,
    WorkflowState.RECOMMENDATIONS_READY,
  );

  const enhanced = await generateEnhancedRecommendations({
    eventType: existing.eventType,
    program: existing.program,
    title: existing.title,
    audience: existing.audience,
    registrationGoal: existing.registrationGoal,
    paidBudget: existing.paidBudget,
  });
  const generated = enhanced.recommendations;

  await prisma.$transaction(async (tx) => {
    await claimBrief(tx, existing);
    await retireAssets(tx, existing, user.id);
    await tx.campaignRecommendation.deleteMany({ where: { briefId } });

    await tx.campaignRecommendation.createMany({
      data: generated.map((item) => ({
        briefId,
        channel: item.channel,
        audience: item.audience,
        reason: item.reason,
        recommendedBudget: item.recommendedBudget,
        editedBudget: item.editedBudget,
        costPerRegistration: item.costPerRegistration,
        estimatedRegistrations: item.estimatedRegistrations,
        isSelected: item.isSelected,
      })),
    });

    if (existing.plan && existing.plan.status === PlanStatus.APPROVED) {
      await tx.campaignPlan.update({
        where: { id: existing.plan.id },
        data: {
          status: PlanStatus.DRAFT,
          approvedById: null,
          approvedAt: null,
        },
      });
      await tx.campaignPlanSelection.deleteMany({
        where: { planId: existing.plan.id },
      });
      await tx.approvalRecord.create({
        data: {
          entityType: ApprovalEntityType.PLAN,
          entityId: existing.plan.id,
          action: ApprovalAction.REVOKE,
          reason: "Recommendations regenerated",
          approvedById: user.id,
        },
      });
    }

    await tx.eventBrief.update({
      where: { id: briefId },
      data: { workflowState: WorkflowState.RECOMMENDATIONS_READY },
    });

    await recordAuditLog(
      {
        briefId,
        userId: user.id,
        userEmail: user.email,
        userRole: user.role,
        action: "RECOMMENDATIONS_GENERATED",
        entityType: "EventBrief",
        entityId: briefId,
        details: {
          channelCount: generated.length,
          channels: generated.map((g) => g.channel),
        },
      },
      tx,
    );
  }, TX_OPTIONS);

  return findEventBriefById(briefId);
}

export async function saveRecommendationEdits(
  user: AuthenticatedUser,
  briefId: string,
  rawInput: unknown,
) {
  const input = saveRecommendationsSchema.parse(rawInput);
  const existing = await getBriefOrThrow(briefId);

  if (existing.workflowState === WorkflowState.LAUNCHED) {
    throw new ConflictError("Cannot edit recommendations of a launched campaign");
  }

  const recById = new Map(existing.recommendations.map((r) => [r.id, r]));
  let hasChanges = false;

  const updates = input.recommendations.map((item) => {
    const rec = recById.get(item.recommendationId);
    if (!rec) {
      throw new ValidationError("Recommendation does not belong to this brief", {
        recommendationId: item.recommendationId,
      });
    }
    const cpr = Number(rec.costPerRegistration);
    if (cpr <= 0 && item.editedBudget > 0) {
      throw new ValidationError(
        `${rec.channel} is a zero-budget channel and cannot be assigned paid media spend`,
      );
    }
    if (
      rec.editedBudget !== item.editedBudget ||
      rec.isSelected !== item.isSelected
    ) {
      hasChanges = true;
    }
    return {
      id: rec.id,
      editedBudget: item.editedBudget,
      isSelected: item.isSelected,
      estimatedRegistrations: computeEstimatedRegistrations(
        item.editedBudget,
        cpr,
      ),
    };
  });

  const shouldRevokePlan =
    hasChanges &&
    (existing.plan?.status === PlanStatus.APPROVED ||
      existing.workflowState === WorkflowState.PLAN_APPROVED ||
      existing.workflowState === WorkflowState.DRAFTS_IN_REVIEW ||
      existing.workflowState === WorkflowState.READY_TO_LAUNCH);

  const nextState = shouldRevokePlan
    ? WorkflowState.RECOMMENDATIONS_READY
    : existing.workflowState;

  if (nextState !== existing.workflowState) {
    assertValidWorkflowTransition(existing.workflowState, nextState);
  }

  await prisma.$transaction(async (tx) => {
    await claimBrief(tx, existing);
    if (hasChanges) await retireAssets(tx, existing, user.id);
    for (const u of updates) {
      const prev = recById.get(u.id);
      if (
        prev &&
        prev.editedBudget === u.editedBudget &&
        prev.isSelected === u.isSelected &&
        prev.estimatedRegistrations === u.estimatedRegistrations
      ) {
        continue;
      }
      await tx.campaignRecommendation.update({
        where: { id: u.id },
        data: {
          editedBudget: u.editedBudget,
          isSelected: u.isSelected,
          estimatedRegistrations: u.estimatedRegistrations,
        },
      });
    }

    if (shouldRevokePlan && existing.plan) {
      await tx.campaignPlan.update({
        where: { id: existing.plan.id },
        data: {
          status: PlanStatus.DRAFT,
          approvedById: null,
          approvedAt: null,
        },
      });
      await tx.campaignPlanSelection.deleteMany({
        where: { planId: existing.plan.id },
      });
      await tx.eventBrief.update({
        where: { id: briefId },
        data: { workflowState: WorkflowState.RECOMMENDATIONS_READY },
      });
      await tx.approvalRecord.create({
        data: {
          entityType: ApprovalEntityType.PLAN,
          entityId: existing.plan.id,
          action: ApprovalAction.REVOKE,
          reason: "Channel budgets or selections edited after plan approval",
          approvedById: user.id,
        },
      });
      await recordAuditLog(
        {
          briefId,
          userId: user.id,
          userEmail: user.email,
          userRole: user.role,
          action: "PLAN_APPROVAL_REVOKED",
          entityType: "CampaignPlan",
          entityId: existing.plan.id,
          details: { reason: "Recommendations edited after approval" },
        },
        tx,
      );
    }

    await recordAuditLog(
      {
        briefId,
        userId: user.id,
        userEmail: user.email,
        userRole: user.role,
        action: "RECOMMENDATIONS_UPDATED",
        entityType: "EventBrief",
        entityId: briefId,
        details: { updatedCount: updates.length },
      },
      tx,
    );
  }, TX_OPTIONS);

  return findEventBriefById(briefId);
}

export async function approveCampaignPlan(
  user: AuthenticatedUser,
  briefId: string,
  rawInput: unknown,
) {
  const input = approvePlanSchema.parse(rawInput);
  const existing = await getBriefOrThrow(briefId);

  if (existing.workflowState === WorkflowState.LAUNCHED) {
    throw new ConflictError("Cannot re-approve a launched campaign plan");
  }

  assertValidWorkflowTransition(
    existing.workflowState,
    WorkflowState.PLAN_APPROVED,
  );

  const recById = new Map(existing.recommendations.map((r) => [r.id, r]));
  if (recById.size === 0) {
    throw new ValidationError(
      "Generate campaign recommendations before approving the plan",
    );
  }

  const normalized = input.selections.map((item) => {
    const rec = recById.get(item.recommendationId);
    if (!rec) {
      throw new ValidationError("Invalid recommendation ID in plan", {
        recommendationId: item.recommendationId,
      });
    }
    const cpr = Number(rec.costPerRegistration);
    if (cpr <= 0 && item.editedBudget > 0) {
      throw new ValidationError(
        `${rec.channel} is a zero-budget channel and cannot be assigned paid media spend`,
      );
    }
    return {
      rec,
      editedBudget: item.editedBudget,
      isSelected: item.isSelected,
      estimatedRegistrations: computeEstimatedRegistrations(
        item.editedBudget,
        cpr,
      ),
    };
  });

  const selectedItems = normalized.filter((n) => n.isSelected);
  if (selectedItems.length === 0) {
    throw new ValidationError(
      "Select at least one campaign channel before approving the plan",
    );
  }

  const totalSelectedBudget = selectedItems.reduce(
    (sum, item) => sum + item.editedBudget,
    0,
  );
  const totalEstimatedRegistrations = selectedItems.reduce(
    (sum, item) => sum + item.estimatedRegistrations,
    0,
  );

  if (totalSelectedBudget > existing.paidBudget) {
    throw new ValidationError(
      `Selected budget ($${totalSelectedBudget.toLocaleString()}) exceeds brief paid budget ($${existing.paidBudget.toLocaleString()})`,
      {
        totalSelectedBudget,
        paidBudget: existing.paidBudget,
      },
    );
  }

  await prisma.$transaction(async (tx) => {
    await claimBrief(tx, existing);
    await retireAssets(tx, existing, user.id);
    for (const item of normalized) {
      if (
        item.rec.editedBudget === item.editedBudget &&
        item.rec.isSelected === item.isSelected &&
        item.rec.estimatedRegistrations === item.estimatedRegistrations
      ) {
        continue;
      }
      await tx.campaignRecommendation.update({
        where: { id: item.rec.id },
        data: {
          editedBudget: item.editedBudget,
          isSelected: item.isSelected,
          estimatedRegistrations: item.estimatedRegistrations,
        },
      });
    }

    const plan = await tx.campaignPlan.upsert({
      where: { briefId },
      update: {
        status: PlanStatus.APPROVED,
        totalSelectedBudget,
        totalEstimatedRegistrations,
        approvedById: user.id,
        approvedAt: new Date(),
      },
      create: {
        briefId,
        status: PlanStatus.APPROVED,
        totalSelectedBudget,
        totalEstimatedRegistrations,
        approvedById: user.id,
        approvedAt: new Date(),
      },
    });

    await tx.campaignPlanSelection.deleteMany({ where: { planId: plan.id } });
    await tx.campaignPlanSelection.createMany({
      data: selectedItems.map((item) => ({
        planId: plan.id,
        recommendationId: item.rec.id,
        channel: item.rec.channel,
        allocatedBudget: item.editedBudget,
        estimatedRegistrations: item.estimatedRegistrations,
      })),
    });

    await tx.eventBrief.update({
      where: { id: briefId },
      data: { workflowState: WorkflowState.PLAN_APPROVED },
    });

    await tx.approvalRecord.create({
      data: {
        entityType: ApprovalEntityType.PLAN,
        entityId: plan.id,
        action: ApprovalAction.APPROVE,
        approvedById: user.id,
      },
    });

    await recordAuditLog(
      {
        briefId,
        userId: user.id,
        userEmail: user.email,
        userRole: user.role,
        action: "PLAN_APPROVED",
        entityType: "CampaignPlan",
        entityId: plan.id,
        details: {
          totalSelectedBudget,
          totalEstimatedRegistrations,
          selectedChannels: selectedItems.map((i) => i.rec.channel),
        },
      },
      tx,
    );
  }, TX_OPTIONS);

  return findEventBriefById(briefId);
}
