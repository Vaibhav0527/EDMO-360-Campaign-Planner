import { AssetType, PlanStatus, WorkflowState, type Prisma } from "@prisma/client";
import { ConflictError } from "@/lib/errors";
import type { findEventBriefById } from "@/lib/repositories/brief.repository";

type Brief = NonNullable<Awaited<ReturnType<typeof findEventBriefById>>>;

// Serialize writes to the same campaign and reject work based on a stale snapshot.
export async function claimBrief(tx: Prisma.TransactionClient, brief: Brief) {
  const result = await tx.eventBrief.updateMany({
    where: { id: brief.id, updatedAt: brief.updatedAt },
    data: { updatedAt: new Date(Math.max(Date.now(), brief.updatedAt.getTime() + 1)) },
  });
  if (!result.count) throw new ConflictError("Campaign changed. Reload before continuing.");
}

// A null current version retires the asset without deleting any of its revisions.
export async function retireAssets(tx: Prisma.TransactionClient, brief: Brief, userId: string) {
  const active = brief.assets.filter(a => a.currentVersionId);
  if (!active.length) return;
  const approved = active.filter(a => a.status === "APPROVED");
  if (approved.length) {
    await tx.approvalRecord.createMany({
      data: approved.map(a => ({
        entityType: "ASSET" as const, entityId: a.id, action: "REVOKE" as const,
        approvedById: userId, reason: "Campaign inputs changed or assets regenerated",
      })),
    });
  }
  await tx.campaignAsset.updateMany({
    where: { briefId: brief.id, currentVersionId: { not: null } },
    data: { currentVersionId: null, status: "DRAFT" },
  });
}

export function requireCurrentAssets(brief: Brief) {
  if (brief.plan?.status !== PlanStatus.APPROVED ||
      (brief.workflowState !== WorkflowState.DRAFTS_IN_REVIEW &&
       brief.workflowState !== WorkflowState.READY_TO_LAUNCH)) {
    throw new ConflictError("Approve the current plan and generate assets first.");
  }
  const channels = new Set(brief.plan.selections.map(s => s.channel));
  const ads = brief.assets.filter(a => a.assetType === AssetType.AD_COPY);
  const complete = channels.size > 0 && ads.length === channels.size &&
    ads.every(a => a.channel && channels.delete(a.channel)) &&
    brief.assets.every(a => a.currentVersionId) &&
    brief.assets.filter(a => a.assetType === AssetType.LANDING_PAGE).length === 1 &&
    brief.assets.filter(a => a.assetType === AssetType.REGISTRATION_FORM).length === 1;
  if (!complete) throw new ConflictError("Regenerate assets for the current plan.");
}
