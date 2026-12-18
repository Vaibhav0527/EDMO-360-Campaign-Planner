import { describe, expect, it, vi } from "vitest";
import { evaluateAssetCompliance } from "@/lib/services/compliance.service";
import { launchCampaign } from "@/lib/services/launch.service";
import { ConflictError, ComplianceBlockedError } from "@/lib/errors";

vi.mock("@/lib/db/prisma", () => ({
  prisma: { $transaction: vi.fn(), eventBrief: { findUnique: vi.fn() } },
}));
import { prisma } from "@/lib/db/prisma";

function form(label: string) {
  return {
    title: "Register",
    fields: [{ name: "email", label, type: "email", required: true }],
    hasEmailConsentField: true,
    emailConsentText: "I consent to receive email updates.",
    submitLabel: "Submit",
  };
}

describe("Form claims", () => {
  it.each([
    ["Guaranteed admission", "PROHIBITED_ADMISSION_GUARANTEE"],
    ["Admission is guaranteed", "PROHIBITED_ADMISSION_GUARANTEE"],
    ["Acceptance will be assured", "PROHIBITED_ADMISSION_GUARANTEE"],
    ["Jobs are 100% guaranteed", "PROHIBITED_EMPLOYMENT_OUTCOME"],
    ["Salary is promised", "PROHIBITED_SALARY_OUTCOME"],
  ])("flags %s at the exact field", (label, ruleId) => {
    const result = evaluateAssetCompliance({
      assetId: "form", assetType: "REGISTRATION_FORM", channel: null, content: form(label),
    });
    expect(result.passed).toBe(false);
    expect(result.violations).toContainEqual(expect.objectContaining({
      assetId: "form", field: "fields[0].label", ruleId,
    }));
  });

  it("allows a disclaimer", () => {
    expect(evaluateAssetCompliance({
      assetId: "form", assetType: "REGISTRATION_FORM", channel: null,
      content: form("Admission is not guaranteed"),
    }).passed).toBe(true);
  });
});

const user = { id: "u", email: "test@example.edu", name: "Test", title: "Lead", role: "MARKETING" as const };

function transaction(count: number, label: string) {
  const brief = {
    id: "b", updatedAt: new Date(), workflowState: "READY_TO_LAUNCH",
    plan: { id: "p", status: "APPROVED", selections: [{ channel: "META" }] },
    assets: ["AD_COPY", "LANDING_PAGE", "REGISTRATION_FORM"].map(assetType => ({
      id: assetType, assetType, channel: assetType === "AD_COPY" ? "META" : null,
      status: "APPROVED", currentVersion: { content: assetType === "REGISTRATION_FORM" ? form(label) : {} },
    })),
  };
  const tx = {
    eventBrief: {
      findUnique: vi.fn().mockResolvedValue(brief),
      updateMany: vi.fn().mockResolvedValue({ count }),
      update: vi.fn(),
    },
    launchRecord: { create: vi.fn() },
    approvalRecord: { create: vi.fn() },
    auditLog: { create: vi.fn() },
  };
  vi.mocked(prisma.$transaction).mockImplementationOnce(async (run) =>
    run(tx as unknown as import("@prisma/client").Prisma.TransactionClient));
  return tx;
}

it("rejects a stale launch before inserting records", async () => {
  const tx = transaction(0, "Email");
  await expect(launchCampaign(user, "b")).rejects.toBeInstanceOf(ConflictError);
  expect(tx.eventBrief.updateMany).toHaveBeenCalledOnce();
  expect(tx.launchRecord.create).not.toHaveBeenCalled();
});

it("rechecks stored labels inside the transaction even for approved assets", async () => {
  const tx = transaction(1, "Admission is guaranteed");
  await expect(launchCampaign(user, "b")).rejects.toBeInstanceOf(ComplianceBlockedError);
  expect(tx.launchRecord.create).not.toHaveBeenCalled();
});

it("writes all launch records through the same transaction", async () => {
  const tx = transaction(1, "Email");
  await launchCampaign(user, "b");
  expect(tx.launchRecord.create).toHaveBeenCalledOnce();
  expect(tx.eventBrief.update).toHaveBeenCalledOnce();
  expect(tx.approvalRecord.create).toHaveBeenCalledOnce();
  expect(tx.auditLog.create).toHaveBeenCalledOnce();
});
