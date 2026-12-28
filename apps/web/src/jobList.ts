import { careerEvidence, demandEvidence } from "./careerEvidence";

export type JobOrder = "figure" | "priority" | "name";
type Named = { id: string; name: string };

/** The featured careers carry extra context. Every other job has the official classification when one exists. */
export const ukDemand = (soc: string) =>
  careerEvidence[soc] ?? demandEvidence(soc);

export function demandLabel(soc: string) {
  const evidence = ukDemand(soc);
  return (
    evidence?.shortage?.label ??
    (evidence?.demand === "Not in high demand"
      ? "Not high"
      : (evidence?.demand ?? "Not assessed"))
  );
}

const infrastructureTrades = ["5241", "5315"];
const demandLevels = ["Critical", "Elevated", "Sector priority"];

function priority(soc: string) {
  const trade = infrastructureTrades.indexOf(soc);
  if (trade >= 0) return trade;
  const level = demandLevels.indexOf(ukDemand(soc)?.demand ?? "");
  return (
    infrastructureTrades.length + (level < 0 ? demandLevels.length : level)
  );
}

/** Highest figure first with missing figures last, or by UK priority, or by name. Ties go by name. */
export function orderJobs<T extends Named>(
  jobs: readonly T[],
  order: JobOrder,
  figure: (job: T) => number | null,
): T[] {
  const byOrder = {
    figure: (a: T, b: T) => {
      const [first, second] = [figure(a), figure(b)];
      if (first === null || second === null)
        return Number(first === null) - Number(second === null);
      return second - first;
    },
    priority: (a: T, b: T) => priority(a.id) - priority(b.id),
    name: () => 0,
  }[order];
  return [...jobs].sort(
    (a, b) => byOrder(a, b) || a.name.localeCompare(b.name),
  );
}
