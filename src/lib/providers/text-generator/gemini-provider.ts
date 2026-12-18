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
  maxRetries?: number;
  fetchFn?: typeof fetch;
}

const CHANNEL_GUIDANCE: Record<CampaignChannel, string> = {
  GOOGLE_SEARCH:
    "High-intent search copy: crisp, direct keyword-relevant phrasing that fits strict search limits.",
  META:
    "Social discovery copy for Instagram/Facebook feeds: engaging, visual, accessible benefit-first hook.",
  LINKEDIN:
    "Professional career-oriented tone for working adults: highlight skill growth, format flexibility, and faculty engagement.",
  RETARGETING:
    "Warm reminder copy for prior site visitors: emphasize upcoming date, live Q&A, and easy registration.",
  ORGANIC:
    "Community and alumni-friendly social post: conversational, informative, shareable.",
  EMAIL:
    "Direct inquiry nurture email snippet: personal, clear agenda, date/time/timezone, and registration call to action.",
};

function isRetryableProviderError(error: unknown): boolean {
  if (!(error instanceof AppError)) return false;
  return (
    error.code === "PROVIDER_UNAVAILABLE" ||
    (error.code === "PROVIDER_HTTP_ERROR" &&
      (error.message.includes("HTTP 429") || error.message.includes("HTTP 5")))
  );
}

/**
 * Optional server-side Gemini provider implementing GenerationProvider.
 * Reads credentials exclusively from server environment variables.
 * Validates structured JSON output via Zod and handles timeouts, retries, and failures.
 */
export class GeminiGenerationProvider implements GenerationProvider {
  public readonly providerType = GeneratorProviderType.LLM;
  public readonly model: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchFn: typeof fetch;

  constructor(config: GeminiProviderConfig = {}) {
    this.apiKey = (config.apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
    this.model =
      (config.model ?? process.env.GEMINI_MODEL ?? "gemini-3.8-flash").trim() ||
      "gemini-3.8-flash";
    this.timeoutMs = config.timeoutMs ?? 12000;
    this.maxRetries = config.maxRetries ?? 1;
    this.fetchFn = config.fetchFn ?? fetch;
  }

  public isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  public async requestStructuredJson<T>(
    prompt: string,
    schema: z.ZodType<T>,
    options: { temperature?: number } = {},
  ): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        return await this.executeStructuredRequest(prompt, schema, options);
      } catch (error) {
        lastError = error;
        if (attempt < this.maxRetries && isRetryableProviderError(error)) {
          await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
          continue;
        }
        throw error;
      }
    }
    throw lastError;
  }

  private async executeStructuredRequest<T>(
    prompt: string,
    schema: z.ZodType<T>,
    options: { temperature?: number },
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
            temperature: options.temperature ?? 0.35,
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
    const guidance = CHANNEL_GUIDANCE[channel];
    const prompt = [
      `You are an enrollment marketing copywriter for ${brief.institution}.`,
      `Write unique, channel-tailored ad copy for the ${brief.program} ${brief.eventType} titled "${brief.title}".`,
      `Channel: ${channel}. Channel style: ${guidance}`,
      `Target audience: ${brief.audience}. Event timestamp: ${brief.dateTime.toISOString()} (${brief.timezone}).`,
      `STRICT character limits (never exceed): headline <= ${limits.headlineMax} characters, description <= ${limits.descriptionMax} characters, primaryText <= ${limits.primaryTextMax} characters.`,
      `Compliance rules: NEVER promise guaranteed admission, guaranteed employment, guaranteed salary, or guaranteed career outcomes.`,
      `Return ONLY valid JSON with exact keys: headline, description, primaryText, cta.`,
    ].join("\n");

    return this.requestStructuredJson(prompt, adCopyContentSchema, {
      temperature: 0.45,
    });
  }

  public async generateLandingPage(
    brief: BriefContext,
  ): Promise<GeneratedLandingPageContent> {
    const prompt = [
      `You are an enrollment marketing copywriter for ${brief.institution}.`,
      `Write an event landing page for the ${brief.program} ${brief.eventType} titled "${brief.title}".`,
      `Target audience: ${brief.audience}. Event timestamp: ${brief.dateTime.toISOString()} (${brief.timezone}).`,
      `Use "admissions@connected.example.edu" as contactEmail.`,
      `Compliance rules: NEVER promise guaranteed admission, employment, salary, or career outcomes.`,
      `Return ONLY valid JSON with exact keys: title, heroHeadline, heroSubheadline, eventSummary, valuePropositions (array of 3 concise non-empty strings), ctaLabel, contactEmail.`,
    ].join("\n");

    return this.requestStructuredJson(prompt, landingPageContentSchema, {
      temperature: 0.4,
    });
  }

  public async generateRegistrationForm(
    brief: BriefContext,
  ): Promise<GeneratedRegistrationFormContent> {
    const prompt = [
      `You are an enrollment operations designer for ${brief.institution}.`,
      `Create an event registration form JSON definition for the ${brief.program} ${brief.eventType} titled "${brief.title}" targeting "${brief.audience}".`,
      `Requirements:`,
      `- hasEmailConsentField MUST be boolean true.`,
      `- emailConsentText MUST be an explicit opt-in consent statement for receiving ${brief.institution} ${brief.program} event emails.`,
      `- fields MUST include full_name (type "text", required true) and email (type "email", required true), plus 1-2 relevant contextual fields (type "text" or "select").`,
      `- Do NOT put the consent checkbox inside fields; consent is rendered separately via hasEmailConsentField and emailConsentText.`,
      `Return ONLY valid JSON with exact keys: title, fields, hasEmailConsentField, emailConsentText, submitLabel.`,
    ].join("\n");

    return this.requestStructuredJson(prompt, registrationFormContentSchema, {
      temperature: 0.3,
    });
  }
}
