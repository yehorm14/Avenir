import { useState, type ReactNode } from "react";
import { careerEvidence } from "./careerEvidence";
import { examplePair, placeJob, type Pair } from "./comparePair";
import { getCareerContent } from "./content";
import Finder from "./Finder";
import { jobFigures } from "./jobFigures";
import PayHistory from "./PayHistory";
import { address } from "./routes";
import Floor from "./stage/Floor";
import GlassRow, { useCrowdPictures } from "./stage/GlassRow";
import { questions, type Question } from "./stage/questions";
import Source from "./stage/Source";
import { NOT_PUBLISHED, pounds } from "./stage/words";
import type { Career, CareerSummary } from "./types";
import { useCareerDetails } from "./useCareerDetails";
import { useCatalogue } from "./useCatalogue";
import "./compare.css";

const sides = ["orange", "blue"] as const;
const words = questions.map((question) => question.word);
const isLong = (name: string) => name.length > 34 || /\w{13}/.test(name);

/** The home page: two jobs, two crowds, and the question under the glass. */
export default function Compare({
  careers,
  pair,
  onPair,
  onPlan,
  children,
}: {
  /** The jobs with a study guide. */
  careers: Career[];
  pair: Pair;
  onPair: (pair: Pair) => void;
  onPlan: (career: Career) => void;
  children: ReactNode;
}) {
  const { jobs, error, retry } = useCatalogue();
  const chosen =
    jobs &&
    [pair, examplePair]
      .map((socs) => socs.map((soc) => jobs.find((job) => job.soc === soc)))
      .find((found) => found.every(Boolean));
  return (
    <>
      {jobs && chosen ? (
        <Comparison
          jobs={jobs}
          two={chosen as [CareerSummary, CareerSummary]}
          careers={careers}
          onPair={onPair}
          onPlan={onPlan}
        />
      ) : (
        <section className="compare-wait">
          <h1>Compare two jobs</h1>
          {error || jobs ? (
            <div role="alert">
              <p className="intro">
                {error || "The figures for these jobs are not available."}
              </p>
              <div className="acts">
                <button className="act" onClick={retry}>
                  Try again
                </button>
              </div>
            </div>
          ) : (
            <p className="intro" role="status">
              Loading the figures…
            </p>
          )}
        </section>
      )}
      <div className="rest">{children}</div>
    </>
  );
}

function Comparison({
  jobs,
  two,
  careers,
  onPair,
  onPlan,
}: {
  jobs: CareerSummary[];
  two: [CareerSummary, CareerSummary];
  careers: Career[];
  onPair: (pair: Pair) => void;
  onPlan: (career: Career) => void;
}) {
  const [index, setIndex] = useState(0);
  const [first, second] = two.map(jobFigures);
  const picture = useCrowdPictures([first, second]);
  const socs: Pair = [two[0].soc, two[1].soc];
  const guides = socs.map((soc) => careers.find((job) => job.soc === soc));

  const side = (i: 0 | 1) => {
    const figures = [first, second][i];
    return (
      <div>
        <Steady index={index}>
          {(question) => {
            const text = question.text(figures);
            return (
              <>
                <span className={text === NOT_PUBLISHED ? "num text" : "num"}>
                  {text}
                </span>
                <p className="cap">{question.caption(figures)}</p>
              </>
            );
          }}
        </Steady>
        <Finder
          label={`Change ${sides[i]} job`}
          jobs={jobs}
          onPick={(soc) => onPair(placeJob(socs, soc, i))}
        />
      </div>
    );
  };

  return (
    <>
      <Floor
        className="compare-floor"
        topic={questions[index].topic}
        two={[first, second]}
        above={
          <>
            <h1
              className={`compare-pair ${two.some((job) => isLong(job.title)) ? "long" : ""}`}
            >
              <a href={address("jobs", socs[0])}>{first.name}</a>
              <span className="sr-only"> or </span>
              <a href={address("jobs", socs[1])}>{second.name}</a>
            </h1>
            <div className="compare-pair compare-sides">
              {side(0)}
              {side(1)}
            </div>
          </>
        }
      />
      <GlassRow
        label="What to compare"
        choices={words}
        index={index}
        picture={picture}
        onPass={setIndex}
        onChoose={setIndex}
      />
      <section className="compare-lead" aria-label="What the figures show">
        <Steady index={index} live>
          {(question) => (
            <div className="compare-finding">
              <h2>{question.finding(first, second)}</h2>
              <div>
                <p>{question.note([first, second])}</p>
                <Source line={question.source(two)} />
              </div>
            </div>
          )}
        </Steady>
      </section>
      <div className="rest">
        <section>
          <h2>Pay since 2007, after inflation</h2>
          <History socs={socs} />
        </section>
        <section>
          <h2>What you would do all day</h2>
          <div className="two compare-two">
            {two.map((job, i) => (
              <div key={job.soc}>
                <JobName job={job} side={i} />
                {guides[i] ? (
                  <ul>
                    {getCareerContent(job.soc, guides[i].family).dayToDay.map(
                      (task) => (
                        <li key={task}>{task}</li>
                      ),
                    )}
                  </ul>
                ) : (
                  <NoGuide />
                )}
              </div>
            ))}
          </div>
        </section>
        <section>
          <h2>What to study first</h2>
          <div className="two compare-two">
            {two.map((job, i) => {
              const guide = guides[i];
              return (
                <div key={job.soc}>
                  <JobName job={job} side={i} />
                  {guide ? (
                    <>
                      <p>
                        {getCareerContent(job.soc, guide.family).broadDegree}.
                      </p>
                      <StarterPay soc={job.soc} />
                    </>
                  ) : (
                    <NoGuide />
                  )}
                  <div className="acts">
                    {guide ? (
                      <button className="act" onClick={() => onPlan(guide)}>
                        Plan this career
                      </button>
                    ) : (
                      <a className="act" href={address("jobs", job.soc)}>
                        See the figures
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </>
  );
}

/** Keeps the room that the longest of the four answers needs, so nothing below it moves. */
function Steady({
  index,
  live,
  children,
}: {
  index: number;
  live?: boolean;
  children: (question: Question) => ReactNode;
}) {
  return (
    <div className="compare-steady">
      {questions.map((question) => (
        <div key={question.topic} className="compare-room" aria-hidden="true">
          {children(question)}
        </div>
      ))}
      <div aria-live={live ? "polite" : undefined}>
        <div key={index} className="compare-shown">
          {children(questions[index])}
        </div>
      </div>
    </div>
  );
}

function History({ socs }: { socs: Pair }) {
  const { details, error, retry } = useCareerDetails(socs);
  const careers = details.filter((career) => career !== null);
  if (careers.length === socs.length) return <PayHistory careers={careers} />;
  return (
    <div className="compare-history-wait">
      {error ? (
        <div role="alert">
          <p>{error}</p>
          <button className="push" onClick={retry}>
            Load the pay history again
          </button>
        </div>
      ) : (
        <p role="status">Loading the pay history…</p>
      )}
    </div>
  );
}

const JobName = ({ job, side }: { job: CareerSummary; side: number }) => (
  <h3>
    <i className={`stage-piece ${sides[side]}`} />
    {job.title}
  </h3>
);

const NoGuide = () => (
  <p>Avenir has figures for this job but no study guide yet.</p>
);

function StarterPay({ soc }: { soc: string }) {
  const salary = careerEvidence[soc]?.salary;
  if (!salary)
    return (
      <p>
        No checked guide to starter pay. The middle pay above is not starting
        pay.
      </p>
    );
  return (
    <>
      <p>Starter pay is about {pounds(salary.low)}.</p>
      <Source
        line={{
          origins: [
            {
              name: "National Careers Service",
              url: salary.source.url,
              period: "checked October 2026",
              status: "guide",
            },
          ],
          notes: [
            `${salary.role}.`,
            `Experienced pay is about ${pounds(salary.high)} a year.`,
          ],
        }}
      />
    </>
  );
}
