import { useEffect, useState } from "react";
import { api } from "./store";
import type { CareerSummary } from "./types";

let request: Promise<CareerSummary[]> | null = null;
let loaded: CareerSummary[] | null = null;

const load = () =>
  (request ??= api<CareerSummary[]>("catalogue").then(
    (jobs) => (loaded = jobs),
    (error: Error) => {
      request = null;
      throw error;
    },
  ));

/** All 412 jobs. The first page that needs them loads them; every later page shares the same list. */
export function useCatalogue() {
  const [jobs, setJobs] = useState(loaded);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let open = true;
    setError("");
    load().then(
      (result) => open && setJobs(result),
      (cause: Error) => open && setError(cause.message),
    );
    return () => {
      open = false;
    };
  }, [attempt]);
  return { jobs, error, retry: () => setAttempt((count) => count + 1) };
}
