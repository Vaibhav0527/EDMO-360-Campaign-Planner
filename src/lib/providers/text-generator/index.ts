import { AppError } from "@/lib/errors";
import { GeminiGenerationProvider } from "@/lib/providers/text-generator/gemini-provider";
import { LLMGenerationProvider } from "@/lib/providers/text-generator/llm-provider";
import { TemplateGenerationProvider } from "@/lib/providers/text-generator/template-provider";
import type { GenerationProvider } from "@/lib/providers/text-generator/types";

export function getGenerationProvider(): GenerationProvider {
  const mode = process.env.TEXT_GENERATOR_PROVIDER ?? "template";
  if (mode === "llm") {
    if (process.env.GEMINI_API_KEY) {
      return new GeminiGenerationProvider({
        apiKey: process.env.GEMINI_API_KEY,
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

// Retry the whole batch so all saved versions identify the provider that produced them.
export async function generateWithFallback<T>(
  generate: (provider: GenerationProvider) => Promise<T>,
) {
  const provider = getGenerationProvider();
  try {
    return { provider, result: await generate(provider) };
  } catch (error) {
    if (!(provider instanceof GeminiGenerationProvider) ||
        !(error instanceof AppError) || !error.code.startsWith("PROVIDER_")) {
      throw error;
    }
    console.warn("Gemini unavailable, using offline templates", error.code);
    const fallback = new TemplateGenerationProvider();
    return { provider: fallback, result: await generate(fallback) };
  }
}
