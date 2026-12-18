import { CampaignChannel, GeneratorProviderType } from "@prisma/client";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import {
  CHANNEL_COPY_LIMITS,
  type BriefContext,
  type GeneratedAdCopyContent,
  type GeneratedLandingPageContent,
  type GeneratedRegistrationFormContent,
  type GenerationProvider,
} from "@/lib/providers/text-generator/types";
import {
  adCopyContentSchema,
  landingPageContentSchema,
  registrationFormContentSchema,
} from "@/lib/validation/asset.schema";

export interface GeminiProviderConfig {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

/**
 * Optional server-side Gemini provider implementing GenerationProvider.
 * Reads credentials exclusively from server environment variables.
 * Validates structured JSON output via Zod and handles timeouts/failures.
 */
export class GeminiGenerationProvider implements GenerationProvider {
  public readonly providerType = GeneratorProviderType.LLM;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly timeoutMs: number;
  private readonly fetchFn: typeof fetch;

  constructor(config: GeminiProviderConfig = {}) {
    this.apiKey = (config.apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
    this.model =
      (config.model ?? process.env.GEMINI_MODEL ?? "gemini-2.5-flash").trim();
    this.timeoutMs = config.timeoutMs ?? 12000;
    this.fetchFn = config.fetchFn ?? fetch;
  }

  private async requestStructuredJson<T>(
    prompt: string,
    schema: z.ZodType<T>,
  ): Promise<T> {
    if (!this.apiKey) {
      throw new AppError(
        "GEMINI_API_KEY is not configured on the server",
        500,
        "PROVIDER_NOT_CONFIGURED",
      );
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;

    let response: Response;
    try {
      response = await this.fetchFn(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.3,
          },
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      if (
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError")
      ) {
        throw new AppError(
          `Gemini generation timed out after ${this.timeoutMs}ms`,
          504,
          "PROVIDER_TIMEOUT",
        );
      }
      throw new AppError(
        "Failed to reach Gemini generation API",
        502,
        "PROVIDER_UNAVAILABLE",
      );
    }

    if (!response.ok) {
      throw new AppError(
        `Gemini API returned HTTP ${response.status}`,
        502,
        "PROVIDER_HTTP_ERROR",
      );
    }

    let rawText: string | undefined;
    try {
      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    } catch {
      throw new AppError(
        "Gemini API returned malformed envelope JSON",
        502,
        "PROVIDER_INVALID_RESPONSE",
      );
    }

    if (!rawText) {
      throw new AppError(
        "Gemini API returned empty candidate content",
        502,
        "PROVIDER_INVALID_RESPONSE",
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      throw new AppError(
        "Gemini API returned non-JSON structured output",
        502,
        "PROVIDER_INVALID_JSON",
      );
    }

    const validated = schema.safeParse(parsedJson);
    if (!validated.success) {
      throw new AppError(
        "Gemini output failed structured schema validation",
        502,
        "PROVIDER_SCHEMA_ERROR",
        validated.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
      );
    }

    return validated.data;
  }

  public async generateAdCopy(
    brief: BriefContext,
    channel: CampaignChannel,
  ): Promise<GeneratedAdCopyContent> {
    const limits = CHANNEL_COPY_LIMITS[channel];
    const prompt = [
      `Generate university enrollment ad copy for ${brief.institution} (${brief.program} ${brief.eventType}: "${brief.title}").`,
      `Channel: ${channel}. Audience: ${brief.audience}. Date: ${brief.dateTime.toISOString()} (${brief.timezone}).`,
      `Strict limits: headline <= ${limits.headlineMax} chars, description <= ${limits.descriptionMax} chars, primaryText <= ${limits.primaryTextMax} chars.`,
      `Never promise admission, employment, or salary outcomes.`,
      `Return JSON with keys: headline, description, primaryText, cta.`,
    ].join(" ");

    return this.requestStructuredJson(prompt, adCopyContentSchema);
  }

  public async generateLandingPage(
    brief: BriefContext,
  ): Promise<GeneratedLandingPageContent> {
    const prompt = [
      `Generate an event landing page for ${brief.institution} (${brief.program} ${brief.eventType}: "${brief.title}").`,
      `Audience: ${brief.audience}. Date: ${brief.dateTime.toISOString()} (${brief.timezone}).`,
      `Use admissions@connected.example.edu as contactEmail. Never promise admission or career outcomes.`,
      `Return JSON with keys: title, heroHeadline, heroSubheadline, eventSummary, valuePropositions (array of 3 strings), ctaLabel, contactEmail.`,
    ].join(" ");

    return this.requestStructuredJson(prompt, landingPageContentSchema);
  }

  public async generateRegistrationForm(
    brief: BriefContext,
  ): Promise<GeneratedRegistrationFormContent> {
    const prompt = [
      `Generate an event registration form definition for ${brief.institution} (${brief.program}: "${brief.title}").`,
      `Include hasEmailConsentField: true, explicit opt-in emailConsentText, submitLabel, title, and fields for full_name and email. Each field must have name, label, type (text or email), and boolean required. Consent is rendered separately.`,
      `Return JSON.`,
    ].join(" ");

    return this.requestStructuredJson(prompt, registrationFormContentSchema);
  }
}
