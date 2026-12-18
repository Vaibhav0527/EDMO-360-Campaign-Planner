import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .refine(
      (val) => val.startsWith("postgresql://") || val.startsWith("postgres://"),
      "DATABASE_URL must be a valid PostgreSQL connection string",
    ),
  DIRECT_URL: z
    .string()
    .min(1, "DIRECT_URL is required for Prisma migrations")
    .refine(
      (val) => val.startsWith("postgresql://") || val.startsWith("postgres://"),
      "DIRECT_URL must be a valid PostgreSQL connection string",
    ),
  AUTH_SECRET: z
    .string()
    .min(16, "AUTH_SECRET must be at least 16 characters"),
  TEXT_GENERATOR_PROVIDER: z.enum(["template", "llm"]).default("template"),
  OPENAI_API_KEY: z.string().optional().default(""),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_MODEL: z.string().trim().min(1).optional().default("gemini-3.1-flash-lite"),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).optional().default(45000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

/**
 * Validates and caches runtime environment variables using Zod.
 * Throws a clear, structured error if required variables are missing or malformed.
 */
export function getEnv(source: Record<string, string | undefined> = process.env): Env {
  if (cachedEnv && source === process.env) {
    return cachedEnv;
  }

  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  if (
    parsed.data.TEXT_GENERATOR_PROVIDER === "llm" &&
    !parsed.data.OPENAI_API_KEY &&
    !parsed.data.GEMINI_API_KEY
  ) {
    throw new Error(
      "Invalid environment configuration: TEXT_GENERATOR_PROVIDER is 'llm' but neither OPENAI_API_KEY nor GEMINI_API_KEY is set.",
    );
  }

  if (source === process.env) {
    cachedEnv = parsed.data;
  }

  return parsed.data;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}
