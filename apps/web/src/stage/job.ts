/** The figures of one job as the stage needs them. A figure that is not published is null. */
export type StageJob = {
  id: string;
  name: string;
  /** Full-time employees, as a head count. */
  jobs: number | null;
  /** The year of that head count when only an older one is published. Null when it is current. */
  jobsYear: string | null;
  /** Middle yearly pay in pounds, with the ends of the middle half when they are published. */
  pay: number | null;
  low: number | null;
  high: number | null;
  /** Yearly change against the typical job, as a fraction: 0.02 is 2% a year faster. */
  trend: number | null;
  /** AI exposure from 0 to 100. */
  ai: number | null;
  /** True when the figure is estimated from a wider group of jobs. */
  widePay: boolean;
  wideTrend: boolean;
};

/** The orange job and the blue job. A side can stay empty. */
export type JobPair = readonly [StageJob | null, StageJob | null];

export const WORKERS_PER_PIECE = 1000;

export const pieceCount = (job: StageJob | null): number =>
  job?.jobs == null ? 0 : Math.round(job.jobs / WORKERS_PER_PIECE);
