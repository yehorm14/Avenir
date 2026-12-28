import { metricAvailable, metricLabel } from "../metricLabel";
import type { Metric } from "../types";

/** One line of source for a figure: who published it, for when, and what to be careful about. */
export type SourceLine = {
  /** Figures that share a publisher, year and status share one entry. */
  origins: {
    name: string;
    url: string | null;
    period: string;
    /** For example "provisional". Never empty. */
    status: string;
  }[];
  notes: string[];
};

export const publishers: Record<string, { name: string; url: string }> = {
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
  suppressed: "withheld because the estimate is unreliable",
  imputed_parent: "estimated from a wider group of jobs",
  cv_high: "less certain because the sample is small",
  fallback_all_employees: "based on part-time as well as full-time employees",
  sources_disagree: "less certain because two studies disagree",
  partial_sources: "based on only part of the source data",
  bridged_soc2010: "matched from an older list of jobs",
};

const has = (metric: Metric, flag: string) => metric.flags.includes(flag);

function statusOf(metric: Metric) {
  if (has(metric, "mock") || metric.status === "mock") return "sample data";
  if (!metricAvailable(metric)) return "not published";
  const words = [
    has(metric, "historical_observation") && "last available",
    has(metric, "provisional") && "provisional",
  ].filter(Boolean);
  if (words.length) return words.join(", ");
  return metric.status === "final" ? "final" : "estimate";
}

function cautionsOf(metrics: Metric[]) {
  return Object.entries(cautions).flatMap(([flag, meaning]) => {
    const count = metrics.filter(
      (metric) =>
        has(metric, flag) && (flag === "suppressed" || metricAvailable(metric)),
    ).length;
    if (!count) return [];
    if (count === metrics.length)
      return [`${meaning[0].toUpperCase()}${meaning.slice(1)}.`];
    return [
      `${count === 1 ? "One of these figures is" : "Some of these figures are"} ${meaning}.`,
    ];
  });
}

/** `reading` says how to read the figure; the rest comes from the metrics themselves. */
export function sourceOf(metrics: Metric[], reading: string): SourceLine {
  const origins = new Map<string, SourceLine["origins"][number]>();
  for (const metric of metrics) {
    const publisher = publishers[metric.source];
    const label = metricLabel(metric);
    const period = label.period.replace(/^(\d{4})-(\d{4})$/, "$1 to $2");
    const status = statusOf(metric);
    origins.set(`${metric.source} ${period} ${status}`, {
      name: publisher?.name ?? label.source,
      url: publisher?.url ?? null,
      period,
      status,
    });
  }
  const indicative = metrics.some(
    (m) => metricAvailable(m) && has(m, "ons_indicative_counts"),
  );
  return {
    origins: [...origins.values()],
    notes: [
      reading,
      ...(indicative ? ["ONS calls these counts indicative."] : []),
      ...cautionsOf(metrics),
    ],
  };
}
