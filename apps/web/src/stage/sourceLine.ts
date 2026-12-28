import { metricLabel } from "../metricLabel";
import type { Metric } from "../types";

/** One line of source for a figure: who published it, for when, and what to be careful about. */
export type SourceLine = {
  origins: { name: string; url: string | null; period: string }[];
  /** For example "provisional". Empty when the figures are final. */
  status: string;
  notes: string[];
};

const publishers: Record<string, { name: string; url: string }> = {
  ons_ashe_t14: {
    name: "ONS",
    url: "https://www.ons.gov.uk/employmentandlabourmarket/peopleinwork/earningsandworkinghours/datasets/occupation4digitsoc2010ashetable14",
  },
  ilo_wp140: {
    name: "ILO Working Paper 140",
    url: "https://webapps.ilo.org/static/english/intserv/working-papers/wp140/index.html",
  },
};

/** What a flag on a metric means for the reader, as the end of a sentence. */
const cautions: Record<string, string> = {
  imputed_parent: "estimated from a wider group of jobs",
  cv_high: "less certain because the sample is small",
  fallback_all_employees: "based on part-time as well as full-time employees",
  sources_disagree: "less certain because two studies disagree",
  partial_sources: "based on only part of the source data",
};

const has = (metric: Metric, flag: string) => metric.flags.includes(flag);

function statusOf(metrics: Metric[]) {
  if (metrics.some((m) => has(m, "mock") || m.status === "mock"))
    return "sample data";
  if (metrics.some((m) => has(m, "provisional"))) return "provisional";
  if (metrics.some((m) => m.status !== "final")) return "estimate";
  return "";
}

function cautionsOf(metrics: Metric[]) {
  const shown = metrics.filter((metric) => metricLabel(metric).available);
  return Object.entries(cautions).flatMap(([flag, meaning]) => {
    const count = shown.filter((metric) => has(metric, flag)).length;
    if (!count) return [];
    if (count === shown.length)
      return [`${meaning[0].toUpperCase()}${meaning.slice(1)}.`];
    return [
      `${count === 1 ? "One of these figures is" : "Some of these figures are"} ${meaning}.`,
    ];
  });
}

/** `reading` says how to read the figure; the rest comes from the metrics themselves. */
export function sourceOf(
  metrics: (Metric | undefined)[],
  reading: string,
): SourceLine {
  const supplied = metrics.filter((metric) => metric !== undefined);
  const origins = new Map<string, SourceLine["origins"][number]>();
  for (const metric of supplied) {
    const publisher = publishers[metric.source];
    const period = metric.as_of.replace(/^(\d{4})-(\d{4})$/, "$1 to $2");
    origins.set(`${metric.source} ${period}`, {
      name: publisher?.name ?? metricLabel(metric).source,
      url: publisher?.url ?? null,
      period,
    });
  }
  const indicative = supplied.some((m) => has(m, "ons_indicative_counts"));
  return {
    origins: [...origins.values()],
    status: statusOf(supplied),
    notes: [
      reading,
      ...(indicative ? ["ONS calls these counts indicative."] : []),
      ...cautionsOf(supplied),
    ],
  };
}
