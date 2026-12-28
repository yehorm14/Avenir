import { useEffect, useState } from "react";
import { api } from "./store";
import type { Career } from "./types";

const loaded = new Map<string, Career>();

/** The full record of each job, null until it has arrived. A record is asked for once per visit. */
export function useCareerDetails(socs: readonly string[]) {
  const [, showArrived] = useState(0);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const wanted = socs.join(" ");
  useEffect(() => {
    const leaving = new AbortController();
    setError("");
    const load = async (soc: string) => {
      const career = await api<Career>(
        `careers/${soc}`,
        undefined,
        leaving.signal,
      );
      loaded.set(soc, career);
      if (!leaving.signal.aborted) showArrived((count) => count + 1);
    };
    Promise.all(
      wanted
        .split(" ")
        .filter((soc) => soc && !loaded.has(soc))
        .map(load),
    ).catch((cause: Error) => {
      if (!leaving.signal.aborted) setError(cause.message);
    });
    return () => leaving.abort();
  }, [wanted, attempt]);
  return {
    details: socs.map((soc) => loaded.get(soc) ?? null),
    error,
    retry: () => setAttempt((count) => count + 1),
  };
}
