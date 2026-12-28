import { useEffect, useRef } from "react";
import { jobFigures } from "./jobFigures";
import { address } from "./routes";
import Source from "./stage/Source";
import { questions } from "./stage/questions";
import type { Career, CareerSummary, Weights } from "./types";
import ScopedComparison from "./ScopedComparison";
import { useCatalogue } from "./useCatalogue";
import "./subject.css";

const subjects = {
  "computer-science": {
    title: "Computer Science",
    roles: ["2134", "3544", "2133", "2135"],
    other: "finance",
  },
  finance: {
    title: "Finance",
    roles: ["2422", "2421", "2433"],
    other: "computer-science",
  },
} as const;
export type Subject = keyof typeof subjects;

/** The careers of one subject, then the comparison by what matters to the visitor. */
export default function SubjectPage({
  subject,
  view,
  careers,
  tags,
  nation,
  onPlan,
}: {
  subject: Subject;
  /** `compare` opens the page at the comparison. */
  view: string | null;
  careers: Career[];
  tags: string[];
  nation: string;
  onPlan: (career: Career, weights: Weights) => void;
}) {
  const { title, roles, other } = subjects[subject];
  const { jobs, error, retry } = useCatalogue();
  const inSubject = <T extends { soc: string }>(all: T[]) =>
    roles.flatMap((soc) => all.find((job) => job.soc === soc) ?? []);
  const own: CareerSummary[] = inSubject(jobs ?? []);

  const comparison = useRef<HTMLElement>(null);
  const ready = !!jobs || !!error;
  useEffect(() => {
    if (view === "compare" && ready) comparison.current?.scrollIntoView();
  }, [view, ready]);

  return (
    <div className="rest subject">
      <section>
        <h1>{title}</h1>
        <p className="intro">
          {roles.length} jobs this subject can lead to. The figures describe
          everyone in the job, not every graduate. See also{" "}
          <a href={address(other)}>{subjects[other].title}</a> or{" "}
          <a href={address("jobs")}>all jobs</a>.
        </p>
        {error ? (
          <div role="alert">
            <p>{error}</p>
            <button className="push" onClick={retry}>
              Try again
            </button>
          </div>
        ) : !jobs ? (
          <p role="status">Loading the jobs…</p>
        ) : (
          <>
            <ul className="subject-jobs">
              {own.map((job) => {
                const figures = jobFigures(job);
                return (
                  <li key={job.soc}>
                    <h2>
                      <a href={address("jobs", job.soc)}>{job.title}</a>
                    </h2>
                    {questions.map((question) => (
                      <p key={question.topic}>
                        <b>{question.text(figures)}</b>
                        <span className="cap">{question.caption(figures)}</span>
                      </p>
                    ))}
                  </li>
                );
              })}
            </ul>
            <div className="subject-sources" data-testid="source-period">
              {questions.map((question) => (
                <Source key={question.topic} line={question.source(own)} />
              ))}
            </div>
          </>
        )}
      </section>
      <section ref={comparison} className="subject-comparison">
        <ScopedComparison
          careers={inSubject(careers)}
          tags={tags}
          nation={nation}
          onPlan={onPlan}
        />
      </section>
    </div>
  );
}
