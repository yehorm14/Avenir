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

/** Jobs that hold every word in their title or sector, or whose code starts with it. Guided jobs
 *  come first, and a word in the title counts before a word in the sector. */
export function findJobs(jobs: CareerSummary[], text: string): CareerSummary[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return jobs.filter((job) => job.match_supported);
  const place = (job: CareerSummary) => {
    const at = job.title.toLowerCase().indexOf(words[0]);
    return at < 0 ? Infinity : at;
  };
  const inTitle = (job: CareerSummary) => Number.isFinite(place(job));
  return jobs
    .filter((job) =>
      words.every(
        (word) =>
          `${job.title} ${job.sector}`.toLowerCase().includes(word) ||
          job.soc.startsWith(word),
      ),
    )
    .sort(
      (a, b) =>
        Number(inTitle(b)) - Number(inTitle(a)) ||
        Number(b.match_supported) - Number(a.match_supported) ||
        (inTitle(a) ? place(a) - place(b) : 0),
    );
}
