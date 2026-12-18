import { AppError } from "@/lib/errors";
import { GeminiGenerationProvider } from "@/lib/providers/text-generator/gemini-provider";
import { LLMGenerationProvider } from "@/lib/providers/text-generator/llm-provider";
import { TemplateGenerationProvider } from "@/lib/providers/text-generator/template-provider";
import type { GenerationProvider } from "@/lib/providers/text-generator/types";

export function isGeminiConfigured(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const mode = (env.TEXT_GENERATOR_PROVIDER ?? "template").trim().toLowerCase();
  return mode === "llm" && Boolean(env.GEMINI_API_KEY?.trim());
}

export function getGenerationProvider(): GenerationProvider {
  const mode = (process.env.TEXT_GENERATOR_PROVIDER ?? "template").trim().toLowerCase();
  if (mode === "llm") {
    if (process.env.GEMINI_API_KEY?.trim()) {
      return new GeminiGenerationProvider({
        apiKey: process.env.GEMINI_API_KEY,
        model: process.env.GEMINI_MODEL,
      });
    }
    return new LLMGenerationProvider({
      openAiApiKey: process.env.OPENAI_API_KEY,
      geminiApiKey: process.env.GEMINI_API_KEY,
    });
  }
  return new TemplateGenerationProvider();
}

export * from "@/lib/providers/text-generator/types";
export { TemplateGenerationProvider } from "@/lib/providers/text-generator/template-provider";
export { LLMGenerationProvider } from "@/lib/providers/text-generator/llm-provider";
export { GeminiGenerationProvider } from "@/lib/providers/text-generator/gemini-provider";

export interface FallbackGenerationResult<T> {
  provider: GenerationProvider;
  usedFallback: boolean;
  fallbackReason: string | null;
  providerLabel: string;
  result: T;
}

// Retry the whole batch so all saved versions identify the provider that produced them.
export async function generateWithFallback<T>(
  generate: (provider: GenerationProvider) => Promise<T>,
): Promise<FallbackGenerationResult<T>> {
  const provider = getGenerationProvider();
  try {
    const result = await generate(provider);
    const isGemini = provider instanceof GeminiGenerationProvider;
    return {
      provider,
      usedFallback: false,
      fallbackReason: null,
      providerLabel: isGemini ? `Gemini AI (${provider.model})` : "Template Fallback",
      result,
    };
  } catch (error) {
    if (
      !(provider instanceof GeminiGenerationProvider) ||
      !(error instanceof AppError) ||
      !error.code.startsWith("PROVIDER_")
    ) {
      throw error;
    }
    console.warn("Gemini unavailable, using offline templates:", error.code);
    const fallback = new TemplateGenerationProvider();
    return {
      provider: fallback,
      usedFallback: true,
      fallbackReason: error.code,
      providerLabel: "Template Fallback",
      result: await generate(fallback),
    };
  }
}
