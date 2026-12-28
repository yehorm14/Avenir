import { metricAvailable, metricLabel } from "./metricLabel";
import { demandTrendLabel, isRelativeDemand } from "./planDocument";
import { NOT_PUBLISHED, pounds, wholeNumber } from "./stage/words";
import type { Career, Metric } from "./types";

const names: Record<string, string> = {
  pay_median: "Middle yearly pay",
  pay_p10: "Pay, 10th percentile",
  pay_p90: "Pay, 90th percentile",
  real_pay_change_10y: "Pay change after inflation",
  jobs: "People in the job",
  demand_trend_2011_19: "Earlier employee-job trend",
  exposure: "AI exposure",
  exposure_uk: "AI exposure, UK cross-check",
  resilience_covid: "Jobs through COVID",
  resilience_cost_of_living: "Pay through the cost-of-living shock",
  resilience_tech_slump: "Adverts through the hiring slump",
  resilience_2008: "Jobs through the 2008 crisis",
  young_worker_share: "Workers aged 16 to 24",
};
const flagNotes: Record<string, string> = {
  historical_observation:
    "This is an older figure; the latest one is not published.",
  bridged_soc2010:
    "Figures before 2021 are estimated from the older SOC 2010 job codes using the ONS crosswalk.",
  bridged_soc2000:
    "Figures before 2011 are estimated from the older SOC 2000 job codes using two ONS crosswalks.",
  recoded_2021:
    "Job codes changed in 2021, so job counts before and after 2021 cannot be compared directly.",
  provisional: "This figure is provisional and may be revised.",
  covid_year:
    "2020 figures are affected by the pandemic: low survey response and furlough.",
  employees_only:
    "Covers employees only; self-employed and freelance workers are not included.",
  suppressed: "ONS withheld this estimate because it was too unreliable.",
  cv_high:
    "This estimate has a sampling error of 10 to 20 percent; treat it with caution.",
  multi_isco:
    "This job spans several international job codes; the score is their weighted average.",
  imputed_parent:
    "No direct figure exists; this is estimated from a wider group of jobs.",
  pending_source: "The data source for this figure has not been loaded yet.",
  mock: "This is sample data, not a real figure.",
  category_level:
    "Measured for a broad job-advert category, not for this exact job.",
  sources_disagree:
    "Two independent studies disagree for this job, so the range is wider.",
  bridged_low_purity:
    "The older job code mixed several different jobs, so the estimates before 2021 may not describe this job well.",
  ons_indicative_counts:
    "ONS says its job counts are indicative, not accurate estimates.",
  partial_sources: "Part of the source data is missing; confidence is lower.",
  fallback_all_employees:
    "Full-time figures were too sparse, so this uses all employees, full-time and part-time.",
};

function nameOf(key: string, metric: Metric) {
  if (key === "demand_trend") return demandTrendLabel(metric);
  if (key === "demand_trend_2011_19" && isRelativeDemand(metric))
    return "Earlier employment trend vs typical";
  return names[key] ?? key.replaceAll("_", " ");
}

function inWords(metric: Metric, value: number) {
  const { unit } = metric;
  if (unit === "GBP/year") return pounds(value);
  if (unit === "thousand jobs") return wholeNumber(value * 1000);
  if (unit.startsWith("fraction"))
    return `${(value * 100).toFixed(1)}%${unit.endsWith("/year") ? " a year" : ""}`;
  if (unit === "score 0-1") return `${Math.round(value * 100)} out of 100`;
  return `${value.toFixed(3)} ${unit}`;
}

/** Every measure of a job with its range, source, status and what to be careful about. */
export default function JobMeasures({ career }: { career: Career }) {
  const measures = {
    ...career.metrics,
    ...(career.jobs_observation && { jobs: career.jobs_observation }),
  };
  return (
    <details>
      <summary>Every measure ({Object.keys(measures).length})</summary>
      <p>
        Checks that failed the placebo test are shown here in full but never
        used to recommend a job.
      </p>
      <dl className="job-measures">
        {Object.entries(measures).map(([key, metric]) => {
          const published = metricAvailable(metric);
          const category = metric.extra.adverts_category;
          return (
            <div key={key}>
              <dt>{nameOf(key, metric)}</dt>
              <dd>
                <b>
                  {published ? inWords(metric, metric.value!) : NOT_PUBLISHED}
                </b>
                {published && metric.low !== null && metric.high !== null && (
                  <p>
                    Range: {inWords(metric, metric.low)} to{" "}
                    {inWords(metric, metric.high)}.
                  </p>
                )}
                <p className="src">
                  {metricLabel(metric).text} · {metric.status} ·{" "}
                  {metric.confidence} confidence
                </p>
                <p className="src">
                  {[
                    metric.note,
                    ...metric.flags.map((flag) => flagNotes[flag]),
                    typeof category === "string" &&
                      `Job-advert category: ${category}.`,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                </p>
              </dd>
            </div>
          );
        })}
      </dl>
    </details>
  );
}
