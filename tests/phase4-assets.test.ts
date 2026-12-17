import { CampaignChannel, GeneratorProviderType, UserRole } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  CHANNEL_COPY_LIMITS,
  TemplateGenerationProvider,
  type BriefContext,
} from "@/lib/providers/text-generator";
import {
  adCopyContentSchema,
  landingPageContentSchema,
  registrationFormContentSchema,
} from "@/lib/validation/asset.schema";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/repositories/user.repository", () => ({
  findUserById: vi.fn(),
}));

import { auth } from "@/auth";
import { findUserById } from "@/lib/repositories/user.repository";
import { POST as postGenerateAssets } from "@/app/api/campaigns/[id]/assets/generate/route";
import { PATCH as patchAsset } from "@/app/api/campaigns/[id]/assets/[assetId]/route";
import { NextRequest } from "next/server";

const SAMPLE_BRIEF: BriefContext = {
  institution: "Connected University",
  eventType: "Webinar",
  program: "Online MBA",
  title: "Online MBA Spring Information Webinar",
  dateTime: new Date("2027-01-14T18:00:00.000Z"),
  timezone: "America/New_York",
  audience: "Working professionals with 3-8 years of experience",
  registrationGoal: 120,
  paidBudget: 4000,
};

describe("Step 5: TemplateGenerationProvider & Asset Validation", () => {
  const provider = new TemplateGenerationProvider();

  it("uses TEMPLATE provider type and works offline", () => {
    expect(provider.providerType).toBe(GeneratorProviderType.TEMPLATE);
  });

  it("generates compliant channel-specific ad copy for all 6 supported channels", async () => {
    const channels: CampaignChannel[] = [
      CampaignChannel.META,
      CampaignChannel.LINKEDIN,
      CampaignChannel.GOOGLE_SEARCH,
      CampaignChannel.RETARGETING,
      CampaignChannel.ORGANIC,
      CampaignChannel.EMAIL,
    ];

    for (const channel of channels) {
      const copy = await provider.generateAdCopy(SAMPLE_BRIEF, channel);
      const parsed = adCopyContentSchema.safeParse(copy);
      expect(parsed.success).toBe(true);

      const limits = CHANNEL_COPY_LIMITS[channel];
      expect(copy.headline.length).toBeLessThanOrEqual(limits.headlineMax);
      expect(copy.description.length).toBeLessThanOrEqual(
        limits.descriptionMax,
      );
      expect(copy.primaryText.length).toBeLessThanOrEqual(
        limits.primaryTextMax,
      );
      expect(copy.cta.length).toBeGreaterThan(0);
    }
  });

  it("generates landing page with program details, benefits, and example.edu contact", async () => {
    const lp = await provider.generateLandingPage(SAMPLE_BRIEF);
    expect(landingPageContentSchema.safeParse(lp).success).toBe(true);
    expect(lp.heroHeadline).toContain("Online MBA");
    expect(lp.valuePropositions.length).toBeGreaterThanOrEqual(3);
    expect(lp.contactEmail).toMatch(/@connected\.example\.edu$/);
  });

  it("generates registration form with explicit email-consent field", async () => {
    const form = await provider.generateRegistrationForm(SAMPLE_BRIEF);
    expect(registrationFormContentSchema.safeParse(form).success).toBe(true);
    expect(form.hasEmailConsentField).toBe(true);
    expect(form.emailConsentText.length).toBeGreaterThan(10);
    expect(form.fields.some((f) => f.name === "email_consent")).toBe(true);
  });

  it("blocks ADMISSIONS role from asset generation and editing APIs with 403", async () => {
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

    const genRes = await postGenerateAssets(
      new NextRequest("http://localhost:3000/api/campaigns/b1/assets/generate", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "b1" }) },
    );
    expect(genRes.status).toBe(403);

    const editRes = await patchAsset(
      new NextRequest("http://localhost:3000/api/campaigns/b1/assets/a1", {
        method: "PATCH",
        body: JSON.stringify({ content: {} }),
      }),
      { params: Promise.resolve({ id: "b1", assetId: "a1" }) },
    );
    expect(editRes.status).toBe(403);
  });
});
