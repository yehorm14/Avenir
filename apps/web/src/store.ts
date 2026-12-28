// Adapted from Max's local-only persistent store in prototypes/pathfinder-game.
import { useEffect, useState } from "react";
import type { Preferences } from "./types";
import { initial, normalisePreferences } from "./preferences";
import { rateLimitMessage } from "./rateLimit";
export { initial } from "./preferences";
export function usePreferences() {
  const [value, setValue] = useState<Preferences>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("avenir.v1") || "null");
      return normalisePreferences(raw);
    } catch {
      return structuredClone(initial);
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("avenir.v1", JSON.stringify(value));
    } catch {
      /* Continue in memory when storage is blocked. */
    }
  }, [value]);
  return [value, setValue] as const;
}
/** A server that never answers counts as a failure, so every page can offer to try again. */
const LONGEST_WAIT = 20_000;
/** The chatbot's server may itself wait 20 seconds for a model, more than once. */
const LONGEST_WAIT_GUIDE = 60_000;

export async function api<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const ending = new AbortController();
  const stop = () => ending.abort(signal?.reason);
  if (signal?.aborted) stop();
  signal?.addEventListener("abort", stop);
  const timer = setTimeout(
    () => ending.abort(new Error("That took too long. Try again.")),
    path === "guide" ? LONGEST_WAIT_GUIDE : LONGEST_WAIT,
  );
  try {
    return await request<T>(path, body, ending.signal);
  } catch (error) {
    throw ending.signal.aborted ? ending.signal.reason : error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}

async function request<T>(
  path: string,
  body: unknown,
  signal: AbortSignal,
): Promise<T> {
  const r = await fetch(`/api/${path}`, {
    signal,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  }).catch((error: unknown) => {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new Error(
      "We couldn’t connect. Check your connection and try again.",
    );
  });
  const limited = rateLimitMessage(r.status, path);
  if (limited) throw new Error(limited);
  const result = await r.json().catch(() => null);
  if (!r.ok || result?.ok === false) {
    const err = result;
    throw new Error(
      typeof err?.error?.message === "string"
        ? err.error.message
        : typeof err?.detail === "string"
          ? err.detail
          : "We couldn't load that. Try again in a moment.",
    );
  }
  return result && typeof result.ok === "boolean" && "data" in result
    ? result.data
    : result;
}
