import type { Page, Preferences } from "./types";

/** Amira, 17, S6 in Glasgow: sample quiz answers, no personal details. Used by the guided example. */
export const amiraAnswers: Record<string, string> = {
  direction: "Architect",
  interests: "Making or designing something; Solving a tricky problem",
  subjects: "Maths; Art and design",
  values: "Long-term demand; Making a useful impact",
  skills: "Maths and data; Drawing or design",
};

/** True while the saved plan came from Amira's prepared answers (unchanged by the visitor's own quiz). */
export function isExampleProfile(
  prefs: Pick<Preferences, "completed" | "discovery">,
): boolean {
  const answers = prefs.discovery?.answers;
  return (
    prefs.completed &&
    prefs.discovery?.mode === "known" &&
    !!answers &&
    Object.entries(amiraAnswers).every(([key, value]) => answers[key] === value)
  );
}

/** The guided journey: answers, then matches, then the evidence, then the plan. */
export const exampleSteps: { page: Page; label: string }[] = [
  { page: "matches", label: "Quiz answers and matches" },
  { page: "evidence", label: "Compare the evidence" },
  { page: "overview", label: "Your plan" },
];

/** Where the visitor's own plan waits while the example is open. Kept apart from the example so neither leaks into the other. */
export const beforeExampleKey = "avenir.v1.beforeExample";

/** Fields the example takes from the sample discovery result. */
export type ExampleResult = {
  weights: Preferences["weights"];
  selected: string[];
  discovery: NonNullable<Preferences["discovery"]>;
};

/**
 * The example plan, built from a clean state: only sample choices, never the visitor's
 * saved opportunities, routes, progress or notes.
 */
export function examplePreferences(
  clean: Preferences,
  result: ExampleResult,
): Preferences {
  return {
    ...structuredClone(clean),
    completed: true,
    answers: {},
    weights: { ...result.weights },
    nation: "Scotland",
    location: "Glasgow",
    selected: result.selected.slice(0, 3),
    discovery: structuredClone(result.discovery),
  };
}

/**
 * The plan to keep aside when the example starts. Restarting the example keeps the
 * earlier stash; a plan with nothing of the visitor's own needs no stash (null).
 */
export function stashForExample(
  current: Preferences,
  existing: Preferences | null,
): Preferences | null {
  if (isExampleProfile(current)) return existing;
  const empty =
    !current.completed &&
    current.selected.length === 0 &&
    current.saved.length === 0 &&
    current.checked.length === 0 &&
    Object.keys(current.routes).length === 0 &&
    Object.keys(current.notes).length === 0 &&
    Object.keys(current.answers).length === 0 &&
    !current.discovery;
  return empty ? null : structuredClone(current);
}
