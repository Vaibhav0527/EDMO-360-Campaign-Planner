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
