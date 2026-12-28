import type { Career } from "../types";
import type { Topic } from "./arrangements";
import type { JobPair, StageJob } from "./job";
import { sourceOf, type SourceLine } from "./sourceLine";
import {
  asWorker,
  NOT_PUBLISHED,
  pounds,
  signedPercent,
  wholeNumber,
} from "./words";

/** One of the four questions the crowds answer. */
export type Question = {
  topic: Exclude<Topic, "plan">;
  word: string;
  value: (job: StageJob) => number | null;
  /** The value as people read it. A missing one says so. */
  text: (job: StageJob) => string;
  caption: string;
  /** Names what the two figures show, so a heading is always true for the pair. */
  finding: (first: StageJob, second: StageJob) => string;
  /** How to read the crowds. Empty when there is nothing to explain. */
  note: (jobs: StageJob[]) => string;
  /** Says how a list sorted by this value is ordered. */
  order: string;
  /** Where one job stands among the others, before "all 411 other jobs". */
  ahead: string;
  /** The same when no other job has a lower value. */
  last: string;
  source: (careers: Pick<Career, "metrics">[]) => SourceLine;
};

function compare(
  value: Question["value"],
  first: StageJob,
  second: StageJob,
  same: string,
  different: (leader: StageJob, difference: number) => string,
) {
  const [a, b] = [value(first), value(second)];
  if (a === null || b === null) return "One of these figures is not published";
  if (a === b) return same;
  return different(a > b ? first : second, Math.abs(a - b));
}

const hasPayRange = (job: StageJob) => job.low !== null && job.high !== null;

function payNote(jobs: StageJob[]) {
  const paid = jobs.filter((job) => job.pay !== null);
  if (!paid.length) return "";
  if (!paid.some(hasPayRange))
    return "Only the middle figure is published, so the crowd stands at that one point.";
  const whose = jobs.length > 1 ? "each" : "the";
  const pointOnly = paid
    .filter((job) => !hasPayRange(job))
    .map(
      (job) =>
        ` No range is published for ${asWorker(job.name)}, so that crowd stands at the middle pay.`,
    );
  return `The middle half of ${whose} crowd lines up by pay. A quarter earn less and a quarter earn more, and they step out. The black line is the middle person.${pointOnly.join("")}`;
}

const metricsOf = (careers: Pick<Career, "metrics">[], key: string) =>
  careers.map((career) => career.metrics[key]);

const people: Question = {
  topic: "people",
  word: "People",
  value: (job) => job.jobs,
  text: (job) => wholeNumber(job.jobs),
  caption: "people in the job",
  finding: (first, second) =>
    compare(
      people.value,
      first,
      second,
      "The same number of people do each job",
      (job) => `More people work as ${asWorker(job.name)}`,
    ),
  note: (jobs) =>
    jobs.length > 1 ? "The bigger the crowd, the more people do the job." : "",
  order: "Most people first",
  ahead: "More people do this than",
  last: "No other job has fewer people",
  source: (careers) =>
    sourceOf(metricsOf(careers, "jobs"), "Full-time employees, not vacancies."),
};

const pay: Question = {
  topic: "pay",
  word: "Pay",
  value: (job) => job.pay,
  text: (job) => pounds(job.pay),
  caption: "middle yearly pay",
  finding: (first, second) =>
    compare(
      pay.value,
      first,
      second,
      "Middle pay is the same",
      (job, difference) =>
        `Middle pay is ${pounds(difference)} higher for ${asWorker(job.name)}`,
    ),
  note: payNote,
  order: "Highest pay first",
  ahead: "Pay is higher than in",
  last: "No other job has lower pay",
  source: (careers) =>
    sourceOf(
      metricsOf(careers, "pay_median"),
      "Middle pay for full-time employees, not starting pay.",
    ),
};

const growth: Question = {
  topic: "growth",
  word: "Growth",
  value: (job) => job.trend,
  text: (job) => signedPercent(job.trend),
  caption: "a year, against the typical job",
  finding: (first, second) =>
    compare(
      growth.value,
      first,
      second,
      "Both jobs grew at the same speed",
      (job) => `Growth was faster for ${asWorker(job.name)}`,
    ),
  note: () =>
    "The line is the typical UK job. The further a crowd’s front row stands ahead of it, the faster the job grew. A front row behind it means slower growth.",
  order: "Fastest growth first",
  ahead: "Growth was faster than in",
  last: "No other job grew more slowly",
  source: (careers) =>
    sourceOf(
      metricsOf(careers, "demand_trend"),
      "Yearly change compared with the typical job. History, not a forecast.",
    ),
};

const ai: Question = {
  topic: "ai",
  word: "AI",
  value: (job) => job.ai,
  text: (job) => wholeNumber(job.ai),
  caption: "AI exposure, out of 100",
  finding: (first, second) =>
    compare(
      ai.value,
      first,
      second,
      "AI could touch the same share of both jobs",
      (job) => `AI could touch more of the work for ${asWorker(job.name)}`,
    ),
  note: (jobs) =>
    `${jobs.length > 1 ? "Each" : "The"} crowd stands on a block as tall as its score. It is not the chance of losing the job.`,
  order: "Most open to AI first",
  ahead: "AI could touch more of this work than in",
  last: "No other job is less open to AI",
  source: (careers) =>
    sourceOf(
      metricsOf(careers, "exposure"),
      "How much of the work AI tools could touch, not the chance of losing the job.",
    ),
};

export const questions: readonly Question[] = [people, pay, growth, ai];

/** Where one job stands among all the others that have this figure. */
export function standing(
  question: Question,
  job: StageJob,
  allJobs: readonly StageJob[],
) {
  const value = question.value(job);
  if (value === null) return "This figure is not published";
  const others = allJobs
    .filter((other) => other.id !== job.id)
    .map(question.value)
    .filter((other) => other !== null);
  const below = others.filter((other) => other < value).length;
  if (!below) return question.last;
  const share =
    below === others.length ? `all ${below}` : `${below} of ${others.length}`;
  return `${question.ahead} ${share} other jobs`;
}

/** The picture in words, for people who cannot see it. */
export function describeCrowds(topic: Topic, jobs: JobPair) {
  const question = questions.find((q) => q.topic === topic) ?? people;
  const parts = jobs.flatMap((job) => {
    if (!job) return [];
    const range =
      topic === "pay" && hasPayRange(job)
        ? `, the middle half from ${pounds(job.low)} to ${pounds(job.high)}`
        : "";
    const said =
      question.value(job) === null
        ? NOT_PUBLISHED.toLowerCase()
        : `${question.text(job)} ${question.caption}${range}`;
    return [`${job.name}: ${said}.`];
  });
  if (topic === "plan") parts.unshift("The dark piece is you.");
  return parts.join(" ");
}
