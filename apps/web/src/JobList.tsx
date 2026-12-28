import { useEffect, useMemo, useRef, useState } from "react";
import { address } from "./routes";
import { examplePair, placeJob, type Pair } from "./comparePair";
import { findJobs, jobFigures } from "./jobFigures";
import { demandLabel, orderJobs, type JobOrder } from "./jobList";
import { metricAvailable } from "./metricLabel";
import type { ListView } from "./Jobs";
import type { CareerSummary } from "./types";
import type { StageJob } from "./stage/job";
import Finder from "./Finder";
import Floor from "./stage/Floor";
import GlassRow, { useCrowdPictures } from "./stage/GlassRow";
import Source from "./stage/Source";
import { questions } from "./stage/questions";

const sides = ["orange", "blue"] as const;
const measures = ["jobs", "pay", "trend", "exposure"] as const;
const orderNames: Record<JobOrder, string> = {
  figure: "",
  priority: "UK priorities first",
  name: "A to Z",
};

export default function JobList({
  jobs,
  pair,
  onPair,
  view,
  onView,
  returnTo,
}: {
  jobs: CareerSummary[];
  pair: Pair;
  onPair: (pair: Pair) => void;
  view: ListView;
  onView: (change: Partial<ListView>) => void;
  /** The job that was open before this list, so Back returns to its row. */
  returnTo: string | null;
}) {
  const { text, order, topic } = view;
  const [passed, setPassed] = useState(topic);
  const question = questions[topic];
  const figures = useMemo(() => jobs.map(jobFigures), [jobs]);
  const two = pair.map(
    (id, side) =>
      figures.find((job) => job.id === id) ??
      figures.find((job) => job.id === examplePair[side])!,
  ) as [StageJob, StageJob];
  const picture = useCrowdPictures(two);

  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const link = list.current?.querySelector<HTMLElement>(
      `a[href="${address("jobs", returnTo ?? "")}"]`,
    );
    link?.focus({ preventScroll: true });
    link?.scrollIntoView({ block: "center" });
  }, [returnTo]);

  const shown = useMemo(() => {
    const found = text.trim()
      ? new Set(findJobs(jobs, text).map((job) => job.soc))
      : null;
    return orderJobs(
      figures.filter((job) => !found || found.has(job.id)),
      order,
      question.value,
    );
  }, [jobs, figures, text, order, question]);

  const current = jobs.filter((job) => {
    const metric = job[measures[topic]];
    return (
      metricAvailable(metric) &&
      !metric.flags.includes("historical_observation")
    );
  });

  return (
    <div className="beside jobs-list">
      <div className="read">
        <h1>All {jobs.length} jobs</h1>
        <Finder
          label="Find a job, sector or job code"
          jobs={jobs}
          text={text}
          onText={(typed) => onView({ text: typed })}
          onPick={(soc) => (window.location.hash = address("jobs", soc))}
        />
        <GlassRow
          className="in-text"
          label="Order the list by"
          choices={questions.map((item) => item.word)}
          index={topic}
          picture={picture}
          onPass={setPassed}
          onChoose={(index) => {
            setPassed(index);
            onView({ topic: index, order: "figure" });
          }}
        />
        <p className="intro" aria-live="polite">
          {orderNames[order] || question.order}. Press a coloured piece to see
          that job’s crowd.
        </p>
        <div className="jobs-ways">
          <div>
            {(["figure", "priority", "name"] as const)
              .filter((other) => other !== order)
              .map((other) => (
                <button
                  key={other}
                  className="push"
                  onClick={() => onView({ order: other })}
                >
                  {orderNames[other] || question.order}
                </button>
              ))}
          </div>
          <div>
            <a href={address("computer-science")}>Computer Science</a>
            <a href={address("finance")}>Finance</a>
          </div>
        </div>
        {text.trim() && (
          <p role="status">
            {shown.length
              ? `${shown.length} of ${jobs.length} jobs match “${text.trim()}”. `
              : `No job matches “${text.trim()}”. Try a shorter word. `}
            <button className="push" onClick={() => onView({ text: "" })}>
              Show all jobs
            </button>
          </p>
        )}
        <ul className="all" ref={list} aria-label="Jobs">
          {shown.map((job) => (
            <li key={job.id}>
              <div>
                <a href={address("jobs", job.id)}>{job.name}</a>
                <span className="src">UK demand: {demandLabel(job.id)}</span>
              </div>
              <span className="jobs-figure">
                {question.text(job)}
                {topic === 0 && job.jobsYear && ` in ${job.jobsYear}`}
              </span>
              <div className="jobs-put">
                {sides.map((side, i) => (
                  <button
                    key={side}
                    aria-label={`Put ${job.name} on the ${side} side`}
                    aria-pressed={two[i].id === job.id}
                    onClick={() =>
                      onPair(
                        placeJob([two[0].id, two[1].id], job.id, i as 0 | 1),
                      )
                    }
                  >
                    <i className={`stage-piece ${side}`} />
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
        <div className="jobs-sources">
          <Source line={question.source(current)} />
          <p className="src">
            Open a job to see which of these apply to it. An older head count
            shows its year.
          </p>
          <p className="src">
            UK demand:{" "}
            <a
              href="https://explore-education-statistics.service.gov.uk/find-statistics/occupations-in-demand/2025"
              target="_blank"
              rel="noreferrer"
            >
              Skills England, Occupations in demand
            </a>
            , 2025, official classification. It measures how hard it is to fill
            jobs, not vacancies or guaranteed work. “UK priorities first” starts
            with electricians and plumbers because the Migration Advisory
            Committee found that the UK needs them for infrastructure.
          </p>
        </div>
      </div>
      <Floor
        className="jobs-floor"
        topic={questions[passed].topic}
        two={two}
        above={
          <div className="jobs-who">
            {two.map((job, i) => (
              <p key={job.id}>
                <i className={`stage-piece ${sides[i]}`} />
                {job.name}
              </p>
            ))}
          </div>
        }
      >
        <a className="act" href={address("discover")}>
          Compare my two jobs
        </a>
      </Floor>
    </div>
  );
}
