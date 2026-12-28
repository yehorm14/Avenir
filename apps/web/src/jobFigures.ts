import type { CareerSummary, Metric } from "./types";
import { metricAvailable } from "./metricLabel";
import type { StageJob } from "./stage/job";

const published = (metric: Metric) =>
  metricAvailable(metric) ? metric.value : null;
const scaled = (value: number | null, by: number) =>
  value === null ? null : Math.round(value * by);
const has = (metric: Metric, flag: string) =>
  metricAvailable(metric) && metric.flags.includes(flag);

export function jobFigures(job: CareerSummary): StageJob {
  const pay = published(job.pay);
  return {
    id: job.soc,
    name: job.title,
    jobs: scaled(published(job.jobs), 1000),
    jobsYear: has(job.jobs, "historical_observation") ? job.jobs.as_of : null,
    pay,
    low: pay === null ? null : job.pay.low,
    high: pay === null ? null : job.pay.high,
    trend: published(job.trend),
    ai: scaled(published(job.exposure), 100),
    widePay: has(job.pay, "imputed_parent"),
    wideTrend: has(job.trend, "imputed_parent"),
  };
}

/** Jobs whose title holds every word (or whose code starts with it), guided jobs first. */
export function findJobs(jobs: CareerSummary[], text: string): CareerSummary[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return jobs.filter((job) => job.match_supported);
  const place = (job: CareerSummary) =>
    job.title.toLowerCase().indexOf(words[0]);
  return jobs
    .filter((job) =>
      words.every(
        (word) =>
          job.title.toLowerCase().includes(word) || job.soc.startsWith(word),
      ),
    )
    .sort(
      (a, b) =>
        Number(b.match_supported) - Number(a.match_supported) ||
        place(a) - place(b),
    );
}
