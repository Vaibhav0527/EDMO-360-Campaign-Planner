import { CampaignChannel, UserRole } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  computeEstimatedRegistrations,
  generateDeterministicRecommendations,
} from "@/lib/services/recommendation-engine";
import {
  approvePlanSchema,
  createBriefSchema,
} from "@/lib/validation/brief.schema";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/repositories/user.repository", () => ({
  findUserById: vi.fn(),
}));

import { auth } from "@/auth";
import { findUserById } from "@/lib/repositories/user.repository";
import { POST as postCampaign } from "@/app/api/campaigns/route";
import { POST as postApprovePlan } from "@/app/api/campaigns/[id]/plan/approve/route";
import { NextRequest } from "next/server";

describe("Steps 3 & 4: Brief, Recommendations & Plan Approval", () => {
  describe("Recommendation calculations", () => {
    it("computes floor(budget / CPR) and never invents paid registrations for zero-budget channels", () => {
      expect(computeEstimatedRegistrations(1600, 32)).toBe(50);
      expect(computeEstimatedRegistrations(100, 32)).toBe(3);
      expect(computeEstimatedRegistrations(0, 25)).toBe(0);
      expect(computeEstimatedRegistrations(0, 0)).toBe(0);
      expect(computeEstimatedRegistrations(500, 0)).toBe(0);
    });

    it("generates 4-6 contextual options with exact paid budget distribution", () => {
      const options = generateDeterministicRecommendations({
        eventType: "Webinar",
        program: "Online MBA",
        title: "MBA Info Webinar",
        audience: "Working professionals",
        registrationGoal: 120,
        paidBudget: 4000,
      });

      expect(options.length).toBeGreaterThanOrEqual(4);
      expect(options.length).toBeLessThanOrEqual(6);

      const paidSum = options
        .filter((o) => o.costPerRegistration > 0)
        .reduce((sum, o) => sum + o.recommendedBudget, 0);
      expect(paidSum).toBe(4000);

      const email = options.find((o) => o.channel === CampaignChannel.EMAIL);
      expect(email?.recommendedBudget).toBe(0);
      expect(email?.estimatedRegistrations).toBe(0);
    });

    it("handles zero paidBudget without inventing registrations", () => {
      const options = generateDeterministicRecommendations({
        eventType: "Info Session",
        program: "Nursing BSN",
        title: "BSN Virtual Info Session",
        audience: "Transfer students",
        registrationGoal: 60,
        paidBudget: 0,
      });

      expect(options.length).toBeGreaterThanOrEqual(4);
      for (const opt of options) {
        expect(opt.recommendedBudget).toBe(0);
        expect(opt.estimatedRegistrations).toBe(0);
      }
    });
  });

  describe("Validation schemas", () => {
    it("rejects invalid brief inputs", () => {
      const badGoal = createBriefSchema.safeParse({
        eventType: "Webinar",
        program: "Online MBA",
        title: "Spring Webinar",
        dateTime: "2027-02-15T18:00:00.000Z",
        timezone: "America/New_York",
        audience: "Working professionals",
        registrationGoal: 0,
        paidBudget: 1000,
      });
      expect(badGoal.success).toBe(false);

      const negativeBudget = createBriefSchema.safeParse({
        eventType: "Webinar",
        program: "Online MBA",
        title: "Spring Webinar",
        dateTime: "2027-02-15T18:00:00.000Z",
        timezone: "America/New_York",
        audience: "Working professionals",
        registrationGoal: 50,
        paidBudget: -100,
      });
      expect(negativeBudget.success).toBe(false);
    });

    it("requires at least one selected channel for plan approval", () => {
      const parsed = approvePlanSchema.safeParse({
        selections: [
          {
            recommendationId: "rec_1",
            editedBudget: 1000,
            isSelected: false,
          },
        ],
      });
      expect(parsed.success).toBe(false);
    });
  });

  describe("API role enforcement on new Brief & Plan endpoints", () => {
    it("blocks ADMISSIONS users from creating briefs and approving plans with 403", async () => {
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

      const createRes = await postCampaign(
        new NextRequest("http://localhost:3000/api/campaigns", {
          method: "POST",
          body: JSON.stringify({}),
        }),
      );
      expect(createRes.status).toBe(403);

      const approveRes = await postApprovePlan(
        new NextRequest("http://localhost:3000/api/campaigns/b_1/plan/approve", {
          method: "POST",
          body: JSON.stringify({}),
        }),
        { params: Promise.resolve({ id: "b_1" }) },
      );
      expect(approveRes.status).toBe(403);
    });
  });
});
