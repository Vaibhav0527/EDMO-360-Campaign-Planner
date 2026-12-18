import { RateLimitError } from "@/lib/errors";

interface BucketEntry {
  timestamps: number[];
}

const buckets = new Map<string, BucketEntry>();

/**
 * In-memory sliding-window rate limiter per user and route scope.
 * Protects AI-backed endpoints from accidental loops or abuse.
 */
export function enforceRateLimit(
  userId: string,
  scope: string,
  options: { maxRequests?: number; windowMs?: number } = {},
): void {
  const maxRequests = options.maxRequests ?? 20;
  const windowMs = options.windowMs ?? 60_000;
  const now = Date.now();
  const key = `${scope}:${userId}`;

  const entry = buckets.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => now - ts < windowMs);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((windowMs - (now - oldest)) / 1000),
    );
    buckets.set(key, entry);
    throw new RateLimitError(retryAfterSeconds);
  }

  entry.timestamps.push(now);
  buckets.set(key, entry);
}

export function resetRateLimits(): void {
  buckets.clear();
}
