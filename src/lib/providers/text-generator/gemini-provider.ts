import { AsyncLocalStorage } from "node:async_hooks";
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
  overallDeadlineMs?: number;
  fetchFn?: typeof fetch;
}

const DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite";
const DEFAULT_GEMINI_TIMEOUT_MS = 45000;
const DEFAULT_VERCEL_EXECUTION_BUDGET_MS = 52000;

// Chat can call both the intent parser and a second generator in one request.
const chatDeadline = new AsyncLocalStorage<number>();
export function withChatDeadline<T>(run: () => T): T {
  return chatDeadline.run(Date.now() + DEFAULT_VERCEL_EXECUTION_BUDGET_MS, run);
}

const CHANNEL_GUIDANCE: Record<CampaignChannel, string> = {
  GOOGLE_SEARCH: "Direct high-intent search copy within strict char limits.",
  META: "Engaging social feed copy with benefit-first hook.",
  LINKEDIN: "Professional career-oriented tone for working adults.",
  RETARGETING: "Warm reminder copy highlighting upcoming date and live Q&A.",
  ORGANIC: "Informative, shareable community & alumni social post.",
  EMAIL: "Personal inquiry nurture email snippet with clear agenda.",
};

function resolveConfiguredTimeoutMs(explicit?: number): number {
  if (typeof explicit === "number" && Number.isFinite(explicit) && explicit >= 1000) {
    return explicit;
  }
  const envVal = Number(process.env.GEMINI_TIMEOUT_MS);
  if (Number.isFinite(envVal) && envVal >= 1000) {
    return Math.min(120000, envVal);
  }
  return DEFAULT_GEMINI_TIMEOUT_MS;
}

function buildThinkingConfig(model: string): Record<string, unknown> | undefined {
  const normalized = model.toLowerCase();
  if (normalized.startsWith("gemini-3")) {
    return { thinkingLevel: "minimal" };
  }
  if (normalized.startsWith("gemini-2.5")) {
    return { thinkingBudget: 0 };
  }
  return undefined;
}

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
 * Validates structured JSON output via Zod and handles timeouts, retries, and diagnostics.
 */
export class GeminiGenerationProvider implements GenerationProvider {
  public readonly providerType = GeneratorProviderType.LLM;
  public readonly model: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly deadlineAt: number;
  private readonly fetchFn: typeof fetch;

  constructor(config: GeminiProviderConfig = {}) {
    this.apiKey = (config.apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
    this.model =
      (config.model ?? process.env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL).trim() ||
      DEFAULT_GEMINI_MODEL;
    this.timeoutMs = resolveConfiguredTimeoutMs(config.timeoutMs);
    this.maxRetries = config.maxRetries ?? 2;
    this.deadlineAt = Math.min(
      chatDeadline.getStore() ?? Infinity,
      Date.now() + (config.overallDeadlineMs ?? DEFAULT_VERCEL_EXECUTION_BUDGET_MS),
    );
    this.fetchFn = config.fetchFn ?? fetch;
  }

  public isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  public async requestStructuredJson<T>(
    prompt: string,
    schema: z.ZodType<T>,
    options: { temperature?: number; maxOutputTokens?: number; retryInvalidOutput?: boolean } = {},
  ): Promise<T> {
    const deadlineAt = this.deadlineAt;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const remainingMs = deadlineAt - Date.now();
      if (remainingMs <= 1000) {
        break;
      }
      const attemptTimeoutMs = Math.min(this.timeoutMs, remainingMs);

      try {
        return await this.executeStructuredRequest(
          prompt,
          schema,
          attempt,
          attemptTimeoutMs,
          options,
        );
      } catch (error) {
        lastError = error;
        const postRemainingMs = deadlineAt - Date.now();
        const backoffMs = 300 * 2 ** attempt;
        if (
          attempt < this.maxRetries &&
          (isRetryableProviderError(error) ||
            (options.retryInvalidOutput && attempt === 0 && error instanceof AppError &&
              ["PROVIDER_INVALID_JSON", "PROVIDER_SCHEMA_ERROR", "PROVIDER_INVALID_RESPONSE"].includes(error.code))) &&
          postRemainingMs > backoffMs + 2000
        ) {
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
          continue;
        }
        throw error;
      }
    }
    throw lastError ?? new AppError("Gemini execution budget exhausted", 504, "PROVIDER_TIMEOUT");
  }

  private async executeStructuredRequest<T>(
    prompt: string,
    schema: z.ZodType<T>,
    attempt: number,
    attemptTimeoutMs: number,
    options: { temperature?: number; maxOutputTokens?: number; retryInvalidOutput?: boolean },
  ): Promise<T> {
    if (!this.apiKey) {
      throw new AppError(
        "GEMINI_API_KEY is not configured on the server",
        500,
        "PROVIDER_NOT_CONFIGURED",
      );
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;
    const startedAt = Date.now();
    const thinkingConfig = buildThinkingConfig(this.model);

    const generationConfig: Record<string, unknown> = {
      responseMimeType: "application/json",
      temperature: options.temperature ?? 0.35,
      maxOutputTokens: options.maxOutputTokens ?? 768,
    };
    if (thinkingConfig) {
      generationConfig.thinkingConfig = thinkingConfig;
    }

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
          generationConfig,
        }),
        signal: AbortSignal.timeout(attemptTimeoutMs),
      });
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      const isTimeout =
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError");
      console.warn("[gemini-provider] request failed", {
        model: this.model,
        attempt: attempt + 1,
        durationMs,
        timeoutMs: attemptTimeoutMs,
        errorCode: isTimeout ? "PROVIDER_TIMEOUT" : "PROVIDER_UNAVAILABLE",
      });
      if (isTimeout) {
        throw new AppError(
          `Gemini generation timed out after ${attemptTimeoutMs}ms`,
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

    const durationMs = Date.now() - startedAt;

    if (!response.ok) {
      console.warn("[gemini-provider] non-OK HTTP status", {
        model: this.model,
        attempt: attempt + 1,
        durationMs,
        httpStatus: response.status,
      });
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
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
      };
      rawText = payload.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text ?? "").join("");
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

    console.info("[gemini-provider] request succeeded", {
      model: this.model,
      attempt: attempt + 1,
      durationMs,
      httpStatus: response.status,
    });

    return validated.data;
  }

  public async generateAdCopy(
    brief: BriefContext,
    channel: CampaignChannel,
  ): Promise<GeneratedAdCopyContent> {
    const limits = CHANNEL_COPY_LIMITS[channel];
    const prompt = [
      `Enrollment copywriter for ${brief.institution}.`,
      `Event: ${brief.program} ${brief.eventType} "${brief.title}" on ${brief.dateTime.toISOString()} (${brief.timezone}).`,
      `Channel: ${channel} (${CHANNEL_GUIDANCE[channel]}). Audience: ${brief.audience}.`,
      `Limits: headline <= ${limits.headlineMax} chars, description <= ${limits.descriptionMax} chars, primaryText <= ${limits.primaryTextMax} chars.`,
      `Never promise admission, employment, salary, or career outcomes.`,
      `JSON keys: headline, description, primaryText, cta.`,
    ].join(" ");

    return this.requestStructuredJson(prompt, adCopyContentSchema, {
      temperature: 0.4,
      maxOutputTokens: 384,
    });
  }

  public async generateLandingPage(
    brief: BriefContext,
  ): Promise<GeneratedLandingPageContent> {
    const prompt = [
      `Enrollment copywriter for ${brief.institution}.`,
      `Landing page for ${brief.program} ${brief.eventType} "${brief.title}" on ${brief.dateTime.toISOString()} (${brief.timezone}).`,
      `Audience: ${brief.audience}. contactEmail: "admissions@connected.example.edu".`,
      `Never promise admission, employment, salary, or career outcomes.`,
      `JSON keys: title, heroHeadline, heroSubheadline, eventSummary, valuePropositions (3 strings), ctaLabel, contactEmail.`,
    ].join(" ");

    return this.requestStructuredJson(prompt, landingPageContentSchema, {
      temperature: 0.4,
      maxOutputTokens: 640,
    });
  }

  public async generateRegistrationForm(
    brief: BriefContext,
  ): Promise<GeneratedRegistrationFormContent> {
    const prompt = [
      `Registration form JSON for ${brief.institution} ${brief.program} ${brief.eventType} "${brief.title}" (${brief.audience}).`,
      `hasEmailConsentField: true, explicit opt-in emailConsentText, fields with full_name (text, required true), email (email, required true), and 1-2 contextual fields (text/select).`,
      `JSON keys: title, fields, hasEmailConsentField, emailConsentText, submitLabel.`,
    ].join(" ");

    return this.requestStructuredJson(prompt, registrationFormContentSchema, {
      temperature: 0.3,
      maxOutputTokens: 512,
    });
  }
}
