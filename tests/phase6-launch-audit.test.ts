import {
  AssetStatus,
  AssetType,
  CampaignChannel,
  LaunchStatus,
  PlanStatus,
  UserRole,
  WorkflowState,
} from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ValidationError } from "@/lib/errors";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/repositories/user.repository", () => ({
  findUserById: vi.fn(),
}));

vi.mock("@/lib/repositories/brief.repository", () => ({
  findEventBriefById: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    $transaction: vi.fn(),
  },
}));

import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { findEventBriefById } from "@/lib/repositories/brief.repository";
import { launchCampaign } from "@/lib/services/launch.service";
import { POST as postLaunch } from "@/app/api/campaigns/[id]/launch/route";
import { NextRequest } from "next/server";

const MARKETING_USER = {
  id: "u_mkt",
  email: "maya.chen@connected.example.edu",
  name: "Maya Chen",
  role: UserRole.MARKETING,
  title: "Director of Enrollment Marketing",
};

function makeReadyBrief(overrides: Record<string, unknown> = {}) {
  return {
    id: "brief_1",
    institution: "Connected University",
    eventType: "Webinar",
    program: "Online MBA",
    title: "Online MBA Webinar",
    dateTime: new Date("2027-01-14T18:00:00.000Z"),
    timezone: "America/New_York",
    audience: "Working professionals",
    registrationGoal: 100,
    paidBudget: 2000,
    updatedAt: new Date("2027-01-01T00:00:00.000Z"),
    workflowState: WorkflowState.READY_TO_LAUNCH,
    plan: {
      id: "plan_1",
      status: PlanStatus.APPROVED,
      totalSelectedBudget: 1600,
      totalEstimatedRegistrations: 50,
      selections: [
        {
          channel: CampaignChannel.LINKEDIN,
          allocatedBudget: 1600,
          estimatedRegistrations: 50,
        },
      ],
    },
    assets: [
      {
        id: "a1",
        assetType: AssetType.AD_COPY,
        channel: CampaignChannel.LINKEDIN,
        title: "LINKEDIN Ad Copy",
        status: AssetStatus.APPROVED,
        currentVersion: {
          id: "v1",
          versionNumber: 1,
          content: {
            headline: "Online MBA Webinar",
            description: "Join Connected University live.",
            primaryText: "Explore our Online MBA curriculum.",
            cta: "Register",
          },
        },
      },
      {
        id: "a2",
        assetType: AssetType.LANDING_PAGE,
        channel: null,
        title: "Shared Landing Page",
        status: AssetStatus.APPROVED as AssetStatus,
        currentVersion: {
          id: "v2",
          versionNumber: 1,
          content: {
            title: "MBA Webinar",
            heroHeadline: "Online MBA Webinar",
            heroSubheadline: "Connected University",
            eventSummary: "Learn about our program.",
            valuePropositions: ["Live faculty Q&A"],
            ctaLabel: "Register",
            contactEmail: "admissions@connected.example.edu",
          },
        },
      },
      {
        id: "a3",
        assetType: AssetType.REGISTRATION_FORM,
        channel: null,
        title: "Shared Registration Form",
        status: AssetStatus.APPROVED,
        currentVersion: {
          id: "v3",
          versionNumber: 1,
          content: {
            title: "Register",
            fields: [],
            hasEmailConsentField: true,
            emailConsentText: "Yes, send me event emails and updates.",
            submitLabel: "Submit",
          },
        },
      },
    ],
    launchRecord: null,
    ...overrides,
  };
}

function mockTx() {
  const tx = {
    eventBrief: {
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      update: vi.fn(),
    },
    launchRecord: { create: vi.fn() },
    approvalRecord: { create: vi.fn() },
    auditLog: { create: vi.fn() },
  };
  vi.mocked(prisma.$transaction).mockImplementationOnce(async (run) =>
    run(tx as unknown as import("@prisma/client").Prisma.TransactionClient),
  );
  return tx;
}

describe("Step 7: Simulated Launch & Audit Completeness", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects launch when any required asset is not approved", async () => {
    const tx = mockTx();
    const brief = makeReadyBrief();
    brief.assets[1].status = AssetStatus.DRAFT;
    vi.mocked(findEventBriefById).mockResolvedValue(brief as never);

    await expect(launchCampaign(MARKETING_USER, "brief_1")).rejects.toThrow(
      ValidationError,
    );
    expect(tx.launchRecord.create).not.toHaveBeenCalled();
  });

  it("executes atomic launch transaction with simulatedOnly summary and audit log", async () => {
    const tx = mockTx();
    const ready = makeReadyBrief();
    const launched = makeReadyBrief({
      workflowState: WorkflowState.LAUNCHED,
      launchRecord: {
        id: "lr_1",
        status: LaunchStatus.SIMULATED_LIVE,
        launchedAt: new Date(),
        summary: { simulatedOnly: true },
      },
    });
    vi.mocked(findEventBriefById)
      .mockResolvedValueOnce(ready as never)
      .mockResolvedValueOnce(launched as never);

    const result = await launchCampaign(MARKETING_USER, "brief_1");
    expect(result.alreadyLaunched).toBe(false);
    expect(tx.launchRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          briefId: "brief_1",
          status: LaunchStatus.SIMULATED_LIVE,
          summary: expect.objectContaining({
            simulatedOnly: true,
            assetCount: 3,
          }),
        }),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "CAMPAIGN_LAUNCHED",
          userEmail: MARKETING_USER.email,
          userRole: UserRole.MARKETING,
        }),
      }),
    );
  });

  it("is idempotent on repeated launch requests without creating duplicate records", async () => {
    const tx = mockTx();
    const alreadyLaunched = makeReadyBrief({
      workflowState: WorkflowState.LAUNCHED,
      launchRecord: {
        id: "lr_1",
        status: LaunchStatus.SIMULATED_LIVE,
        launchedAt: new Date(),
        summary: { simulatedOnly: true },
      },
    });
    vi.mocked(findEventBriefById).mockResolvedValue(alreadyLaunched as never);

    const result = await launchCampaign(MARKETING_USER, "brief_1");
    expect(result.alreadyLaunched).toBe(true);
    expect(tx.launchRecord.create).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated /api/campaigns/[id]/launch with 401", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null as never);
    const res = await postLaunch(
      new NextRequest("http://localhost:3000/api/campaigns/b1/launch", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "b1" }) },
    );
    expect(res.status).toBe(401);
  });
});
