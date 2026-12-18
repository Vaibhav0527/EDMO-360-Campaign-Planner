import { afterEach, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";
import {
  generateWithFallback, GeminiGenerationProvider, TemplateGenerationProvider,
} from "@/lib/providers/text-generator";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("keeps successful Gemini output and its provider", async () => {
  vi.stubEnv("TEXT_GENERATOR_PROVIDER", "llm");
  vi.stubEnv("GEMINI_API_KEY", "fixture");
  const output = await generateWithFallback(async () => "draft");
  expect(output.provider).toBeInstanceOf(GeminiGenerationProvider);
  expect(output.result).toBe("draft");
});

it("retries provider failures offline and reports the real provider", async () => {
  vi.stubEnv("TEXT_GENERATOR_PROVIDER", "llm");
  vi.stubEnv("GEMINI_API_KEY", "fixture");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const output = await generateWithFallback(async provider => {
    if (provider instanceof GeminiGenerationProvider) {
      throw new AppError("timeout", 504, "PROVIDER_TIMEOUT");
    }
    return "offline draft";
  });
  expect(output.provider).toBeInstanceOf(TemplateGenerationProvider);
  expect(output.result).toBe("offline draft");
});

it("does not swallow unrelated application errors", async () => {
  vi.stubEnv("TEXT_GENERATOR_PROVIDER", "llm");
  vi.stubEnv("GEMINI_API_KEY", "fixture");
  await expect(generateWithFallback(async () => {
    throw new Error("application error");
  })).rejects.toThrow("application error");
});
