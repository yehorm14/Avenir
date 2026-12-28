import type { CareerSummary, Metric } from "./types";
import { metricAvailable } from "./metricLabel";

export type Measure = "pay" | "jobs" | "trend" | "exposure";

/** One job's figures as the crowds draw them. Null means not published, never zero. */
export type JobFigures = {
  soc: string;
  title: string;
  pay: number | null;
  low: number | null;
  high: number | null;
  /** Full-time employees, as a whole number of people. */
  jobs: number | null;
  /** Yearly change against the typical job, as a fraction: 0.02 is 2% a year faster. */
  trend: number | null;
  /** How much of the work AI tools could touch, 0 to 100. */
  exposure: number | null;
  /** True where the figure is estimated from a wider group of jobs. */
  borrowed: Record<Measure, boolean>;
};

const published = (metric: Metric) =>
  metricAvailable(metric) ? metric.value : null;
const scaled = (value: number | null, by: number) =>
  value === null ? null : Math.round(value * by);
const isBorrowed = (metric: Metric) =>
  metricAvailable(metric) && metric.flags.includes("imputed_parent");

export function jobFigures(job: CareerSummary): JobFigures {
  const pay = published(job.pay);
  return {
    soc: job.soc,
    title: job.title,
    pay,
    low: pay === null ? null : job.pay.low,
    high: pay === null ? null : job.pay.high,
    jobs: scaled(published(job.jobs), 1000),
    trend: published(job.trend),
    exposure: scaled(published(job.exposure), 100),
    borrowed: {
      pay: isBorrowed(job.pay),
      jobs: isBorrowed(job.jobs),
      trend: isBorrowed(job.trend),
      exposure: isBorrowed(job.exposure),
    },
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
