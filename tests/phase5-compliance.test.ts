import {
  AssetStatus,
  AssetType,
  CampaignChannel,
  PlanStatus,
  UserRole,
  WorkflowState,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { evaluateAssetCompliance } from "@/lib/services/compliance.service";
import { evaluateLaunchReadiness } from "@/lib/services/launch.service";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/repositories/user.repository", () => ({
  findUserById: vi.fn(),
}));

import { auth } from "@/auth";
import { findUserById } from "@/lib/repositories/user.repository";
import { POST as postLaunch } from "@/app/api/campaigns/[id]/launch/route";
import { NextRequest } from "next/server";

describe("Step 6: Centralized Compliance & Approval Gates", () => {
  describe("Google Search & channel character limit boundaries", () => {
    it("allows Google headline at 30 chars and description at 90 chars", () => {
      const result = evaluateAssetCompliance({
        assetId: "a_g1",
        assetType: AssetType.AD_COPY,
        channel: CampaignChannel.GOOGLE_SEARCH,
        content: {
          headline: "A".repeat(30),
          description: "B".repeat(90),
          primaryText: "C".repeat(90),
          cta: "Register Now",
        },
      });
      expect(result.passed).toBe(true);
      expect(result.violations).toHaveLength(0);
    });

    it("blocks Google headline at 31 chars and description at 91 chars", () => {
      const result = evaluateAssetCompliance({
        assetId: "a_g2",
        assetType: AssetType.AD_COPY,
        channel: CampaignChannel.GOOGLE_SEARCH,
        content: {
          headline: "A".repeat(31),
          description: "B".repeat(91),
          primaryText: "C".repeat(40),
          cta: "Register Now",
        },
      });
      expect(result.passed).toBe(false);
      expect(result.violations.map((v) => v.ruleId)).toEqual(
        expect.arrayContaining([
          "GOOGLE_HEADLINE_MAX_30",
          "GOOGLE_DESCRIPTION_MAX_90",
        ]),
      );
    });

    it("enforces Meta headline 40-char limit", () => {
      const result = evaluateAssetCompliance({
        assetId: "a_m1",
        assetType: AssetType.AD_COPY,
        channel: CampaignChannel.META,
        content: {
          headline: "M".repeat(41),
          description: "Short description",
          primaryText: "Short primary text",
          cta: "Register",
        },
      });
      expect(result.passed).toBe(false);
      expect(result.violations[0].ruleId).toBe("META_HEADLINE_LIMIT");
    });
  });

  describe("Prohibited claims & wording variations", () => {
    it("blocks admission guarantees and promised employment/salary outcomes", () => {
      const samples = [
        "Guaranteed admission for qualified applicants",
        "Applicants will be admitted upon completing the webinar",
        "100% job placement within 60 days",
        "Guaranteed salary increase after graduation",
        "We promise you a job with top employers",
        "Guaranteed career outcomes for every student",
      ];

      for (const text of samples) {
        const res = evaluateAssetCompliance({
          assetId: "a_claim",
          assetType: AssetType.AD_COPY,
          channel: CampaignChannel.LINKEDIN,
          content: {
            headline: "Explore Online MBA",
            description: "Join our live info session",
            primaryText: text,
            cta: "Register",
          },
        });
        expect(res.passed, `Expected "${text}" to fail compliance`).toBe(false);
      }
    });

    it("blocks prohibited claims on landing page value propositions", () => {
      const res = evaluateAssetCompliance({
        assetId: "a_lp",
        assetType: AssetType.LANDING_PAGE,
        channel: null,
        content: {
          title: "Online MBA Webinar",
          heroHeadline: "Online MBA Info Session",
          heroSubheadline: "Connected University",
          eventSummary: "Explore our curriculum.",
          valuePropositions: ["Guaranteed employment after graduation"],
          ctaLabel: "Register",
          contactEmail: "admissions@connected.example.edu",
        },
      });
      expect(res.passed).toBe(false);
      expect(res.violations[0].ruleId).toBe("PROHIBITED_EMPLOYMENT_OUTCOME");
      expect(res.violations[0].field).toBe("valuePropositions[0]");
    });
  });

  describe("Registration form email consent", () => {
    it("blocks registration form missing explicit email-consent field", () => {
      const res = evaluateAssetCompliance({
        assetId: "a_form",
        assetType: AssetType.REGISTRATION_FORM,
        channel: null,
        content: {
          title: "Event Registration",
          fields: [],
          hasEmailConsentField: false,
          emailConsentText: "",
          submitLabel: "Submit",
        },
      });
      expect(res.passed).toBe(false);
      expect(res.violations[0].ruleId).toBe("MISSING_EMAIL_CONSENT_FIELD");
    });
  });

  describe("Launch readiness & role gates", () => {
    it("blocks launch if any asset is unapproved or fails compliance revalidation", () => {
      const readiness = evaluateLaunchReadiness({
        workflowState: WorkflowState.DRAFTS_IN_REVIEW,
        plan: {
          status: PlanStatus.APPROVED,
          selections: [{ channel: CampaignChannel.GOOGLE_SEARCH }],
        },
        assets: [
          {
            id: "a1",
            assetType: AssetType.AD_COPY,
            channel: CampaignChannel.GOOGLE_SEARCH,
            title: "GOOGLE_SEARCH Ad Copy",
            status: AssetStatus.APPROVED,
            currentVersion: {
              id: "v1",
              versionNumber: 1,
              // Stale approved version that violates 30-char limit
              content: {
                headline: "This headline is way over thirty chars",
                description: "Short description",
                primaryText: "Short text",
                cta: "Register",
              },
            },
          },
          {
            id: "a2",
            assetType: AssetType.LANDING_PAGE,
            channel: null,
            title: "Shared Landing Page",
            status: AssetStatus.DRAFT,
            currentVersion: {
              id: "v2",
              versionNumber: 1,
              content: {
                title: "Page",
                heroHeadline: "Hero",
                heroSubheadline: "Sub",
                eventSummary: "Summary",
                valuePropositions: ["Benefit"],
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
                title: "Form",
                fields: [],
                hasEmailConsentField: true,
                emailConsentText: "Yes, send me event emails and updates.",
                submitLabel: "Submit",
              },
            },
          },
        ],
      });

      expect(readiness.ready).toBe(false);
      expect(readiness.compliancePassed).toBe(false);
      expect(readiness.allAssetsApproved).toBe(false);
      expect(readiness.violations[0].ruleId).toBe("GOOGLE_HEADLINE_MAX_30");
    });

    it("blocks ADMISSIONS role from /api/campaigns/[id]/launch with 403", async () => {
      vi.mocked(auth).mockResolvedValue({
        user: { id: "u_adm", role: UserRole.ADMISSIONS },
      } as never);
      vi.mocked(findUserById).mockResolvedValue({
        id: "u_adm",
        email: "alex.rivera@connected.example.edu",
        name: "Alex Rivera",
        passwordHash: "hashed",
        role: UserRole.ADMISSIONS,
        title: "Senior Admissions Advisor",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await postLaunch(
        new NextRequest("http://localhost:3000/api/campaigns/b1/launch", {
          method: "POST",
        }),
        { params: Promise.resolve({ id: "b1" }) },
      );
      expect(res.status).toBe(403);
    });
  });
});
