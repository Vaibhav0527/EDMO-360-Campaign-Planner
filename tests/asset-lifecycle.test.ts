import type { Prisma } from "@prisma/client";
import { expect, it, vi } from "vitest";
import { claimBrief, requireCurrentAssets } from "@/lib/services/asset-lifecycle";

type Snapshot = Parameters<typeof requireCurrentAssets>[0];

function snapshot() {
  return {
    id: "brief", updatedAt: new Date(), workflowState: "DRAFTS_IN_REVIEW",
    plan: { status: "APPROVED", selections: [{ channel: "META" }] },
    assets: [
      { assetType: "AD_COPY", channel: "META", currentVersionId: "ad" },
      { assetType: "LANDING_PAGE", currentVersionId: "page" },
      { assetType: "REGISTRATION_FORM", currentVersionId: "form" },
    ],
  } as Snapshot;
}

it("requires an approved plan even when the workflow looks ready", () => {
  const brief = snapshot();
  expect(() => requireCurrentAssets(brief)).not.toThrow();
  brief.plan!.status = "DRAFT";
  expect(() => requireCurrentAssets(brief)).toThrow(/Approve/);
});

it("rejects retired channels and incomplete shared assets", () => {
  const brief = snapshot();
  brief.assets[0].channel = "EMAIL";
  expect(() => requireCurrentAssets(brief)).toThrow(/Regenerate/);
  brief.assets[0].channel = "META";
  brief.assets.pop();
  expect(() => requireCurrentAssets(brief)).toThrow(/Regenerate/);
});

it("rejects a transaction when the brief changed during generation", async () => {
  const updateMany = vi.fn().mockResolvedValue({ count: 0 });
  const tx = { eventBrief: { updateMany } } as unknown as Prisma.TransactionClient;
  await expect(claimBrief(tx, snapshot())).rejects.toThrow(/Reload/);
});
