/** Friendly text for HTTP 429 from a rate-limited route. */

export const GUIDE_RATE_LIMITED =
  "The guide is getting a lot of questions. Try again in a minute.";

/** The message for a 429 on this API path, or null when the status or path is not rate limited. */
export function rateLimitMessage(status: number, path: string): string | null {
  if (status !== 429) return null;
  if (path === "guide" || path.startsWith("guide?")) return GUIDE_RATE_LIMITED;
  return "Too many requests. Try again in a minute.";
}
