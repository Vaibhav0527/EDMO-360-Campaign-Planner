import { CampaignChannel, GeneratorProviderType, UserRole } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { AppError, handleApiError } from "@/lib/errors";
import {
  GeminiGenerationProvider,
  getGenerationProvider,
  TemplateGenerationProvider,
  type BriefContext,
} from "@/lib/providers/text-generator";
import { handleChatCommand } from "@/lib/services/chat-planner.service";

const SAMPLE_BRIEF: BriefContext = {
  institution: "Connected University",
  eventType: "Webinar",
  program: "Online MBA",
  title: "Online MBA Spring Information Webinar",
  dateTime: new Date("2027-01-14T18:00:00.000Z"),
  timezone: "America/New_York",
  audience: "Working professionals",
  registrationGoal: 120,
  paidBudget: 4000,
};

describe("Step 8: GeminiGenerationProvider & Security Audit", () => {
  it("keeps TemplateGenerationProvider functional offline when no LLM keys exist", () => {
    const prevProvider = process.env.TEXT_GENERATOR_PROVIDER;
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.TEXT_GENERATOR_PROVIDER;
    delete process.env.GEMINI_API_KEY;

    const provider = getGenerationProvider();
    expect(provider).toBeInstanceOf(TemplateGenerationProvider);
    expect(provider.providerType).toBe(GeneratorProviderType.TEMPLATE);

    process.env.TEXT_GENERATOR_PROVIDER = prevProvider;
    process.env.GEMINI_API_KEY = prevKey;
  });

  it("validates structured JSON output from Gemini API", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      headline: "Online MBA Webinar",
                      description: "Join Connected University live on Jan 14.",
                      primaryText: "Explore our flexible Online MBA curriculum.",
                      cta: "Register Now",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const provider = new GeminiGenerationProvider({
      apiKey: "test-gemini-key",
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    const result = await provider.generateAdCopy(
      SAMPLE_BRIEF,
      CampaignChannel.GOOGLE_SEARCH,
    );
    expect(result.headline).toBe("Online MBA Webinar");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("generativelanguage.googleapis.com"),
      expect.objectContaining({
        headers: expect.objectContaining({
          "x-goog-api-key": "test-gemini-key",
        }),
      }),
    );
  });

  it("handles Gemini API timeouts with 504 PROVIDER_TIMEOUT", async () => {
    const timeoutErr = new Error("Timed out");
    timeoutErr.name = "TimeoutError";
    const fetchMock = vi.fn().mockRejectedValue(timeoutErr);

    const provider = new GeminiGenerationProvider({
      apiKey: "test-gemini-key",
      timeoutMs: 50,
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    await expect(
      provider.generateAdCopy(SAMPLE_BRIEF, CampaignChannel.META),
    ).rejects.toMatchObject({
      statusCode: 504,
      code: "PROVIDER_TIMEOUT",
    });
  });

  it("handles invalid JSON and schema violations from Gemini API", async () => {
    const invalidJsonFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "not-json" }] } }],
        }),
        { status: 200 },
      ),
    );
    const p1 = new GeminiGenerationProvider({
      apiKey: "test-key",
      fetchFn: invalidJsonFetch as unknown as typeof fetch,
    });
    await expect(p1.generateLandingPage(SAMPLE_BRIEF)).rejects.toMatchObject({
      code: "PROVIDER_INVALID_JSON",
    });

    const badSchemaFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify({ headline: "" }) }],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );
    const p2 = new GeminiGenerationProvider({
      apiKey: "test-key",
      fetchFn: badSchemaFetch as unknown as typeof fetch,
    });
    await expect(
      p2.generateAdCopy(SAMPLE_BRIEF, CampaignChannel.META),
    ).rejects.toMatchObject({
      code: "PROVIDER_SCHEMA_ERROR",
    });
  });

  it("handles provider HTTP failures cleanly without leaking keys", async () => {
    const httpErrFetch = vi
      .fn()
      .mockResolvedValue(new Response("Upstream error", { status: 503 }));
    const provider = new GeminiGenerationProvider({
      apiKey: "super-secret-key-123",
      fetchFn: httpErrFetch as unknown as typeof fetch,
    });

    try {
      await provider.generateRegistrationForm(SAMPLE_BRIEF);
      expect.unreachable("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).message).not.toContain("super-secret-key-123");
      expect((err as AppError).code).toBe("PROVIDER_HTTP_ERROR");
    }
  });

  it("normalizes malformed JSON SyntaxError as 400 INVALID_JSON", async () => {
    const res = handleApiError(new SyntaxError("Unexpected token"));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("INVALID_JSON");
  });

  it("requires explicit confirmation before approving or launching via chat assistant", async () => {
    const mktUser = {
      id: "u_mkt",
      email: "maya.chen@connected.example.edu",
      name: "Maya Chen",
      role: UserRole.MARKETING,
      title: "Director of Enrollment Marketing",
    };

    const approvePrompt = await handleChatCommand(mktUser, {
      message: "approve plan",
      briefId: "b_1",
    });
    expect(approvePrompt.pendingAction?.type).toBe("APPROVE_PLAN");

    const launchPrompt = await handleChatCommand(mktUser, {
      message: "launch campaign",
      briefId: "b_1",
    });
    expect(launchPrompt.pendingAction?.type).toBe("LAUNCH_CAMPAIGN");
  });
});
