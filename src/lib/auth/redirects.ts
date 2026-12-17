/**
 * Validates and normalizes callbackUrl to prevent open-redirect vulnerabilities.
 * Only relative same-origin paths starting with a single "/" are permitted.
 */
export function sanitizeCallbackUrl(rawUrl?: string | null): string {
  if (!rawUrl) {
    return "/";
  }

  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return "/";
  }

  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") {
      return "/";
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return "/";
  }
}
