import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Attributions } from "./Attributions";
import { getCareerContent } from "./content";
import { placeJob, type Pair } from "./comparePair";
import { careerEvidence } from "./careerEvidence";
import { jobFigures } from "./jobFigures";
import { ukDemand } from "./jobList";
import { address } from "./routes";
import type { Career, CareerSummary } from "./types";
import type { JobPair } from "./stage/job";
import Floor from "./stage/Floor";
import GlassRow, { useCrowdPictures } from "./stage/GlassRow";
import StageSource from "./stage/Source";
import { questions, standing } from "./stage/questions";
import { NOT_PUBLISHED, pounds, wholeNumber } from "./stage/words";
import JobMeasures from "./JobMeasures";
import JobStatistics from "./JobStatistics";
import PayHistory from "./PayHistory";
import { useCareerDetails } from "./useCareerDetails";

type Link = { label: string; url: string };
type Actions = {
  onPlan: (career: Career) => void;
  onExplore: (career: Career) => void;
  saved: string[];
  onToggleSave: (id: string) => void;
};
const noGuide =
  "Avenir has figures for this job but no study guide yet. The quiz and the plans cover 20 jobs.";
const demandRelease: Link = {
  label: "Skills England, Occupations in demand 2025",
  url: "https://explore-education-statistics.service.gov.uk/find-statistics/occupations-in-demand/2025",
};

const Outside = ({ to }: { to: Link }) => (
  <a href={to.url} target="_blank" rel="noreferrer">
    {to.label}
  </a>
);
const List = ({ items }: { items: string[] }) => (
  <ul>
    {items.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ul>
);
const isLongName = (name: string) => name.length > 34 || /\w{13}/.test(name);

export default function JobPage({
  job,
  jobs,
  pair,
  onPair,
  topic,
  onTopic,
  ...actions
}: {
  job: CareerSummary;
  jobs: CareerSummary[];
  pair: Pair;
  onPair: (pair: Pair) => void;
  topic: number;
  onTopic: (topic: number) => void;
} & Actions) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  const { details, error, retry } = useCareerDetails([job.soc]);
  const career = details[0];

  const [shown, setShown] = useState(topic);
  const question = questions[shown];
  const all = useMemo(() => jobs.map(jobFigures), [jobs]);
  const figures = useMemo(() => jobFigures(job), [job]);
  // The job keeps the side it already has on the Compare page.
  const side = pair[1] === job.soc ? 1 : 0;
  const two: JobPair = side ? [null, figures] : [figures, null];
  const picture = useCrowdPictures(two);
  const guide = job.match_supported && career;

  return (
    <>
      <div className="beside job-page">
        <div className="read">
          <h1
            ref={heading}
            tabIndex={-1}
            className={isLongName(job.title) ? "long" : undefined}
          >
            {job.title}
          </h1>
          <p className="intro">
            {guide
              ? getCareerContent(guide.soc, guide.family).intro
              : job.match_supported
                ? ""
                : `${career?.skills.length ? `${career.summary} ` : ""}${noGuide}`}
          </p>
          <div className="acts">
            {career?.pathway_available && (
              <button className="act" onClick={() => actions.onPlan(career)}>
                Plan this career
              </button>
            )}
            <a
              className="act quiet"
              href={address("discover")}
              onClick={() => onPair(placeJob(pair, job.soc, side))}
            >
              Compare this job
            </a>
          </div>
          <GlassRow
            className="in-text"
            label="Which figure to show"
            choices={questions.map((item) => item.word)}
            index={topic}
            picture={picture}
            onPass={setShown}
            onChoose={(index) => {
              setShown(index);
              onTopic(index);
            }}
          />
          <div className="job-fact" aria-live="polite">
            <div>
              <span
                className={
                  question.value(figures) === null ? "num text" : "num"
                }
              >
                {question.text(figures)}
              </span>
              <p className="cap">{question.caption(figures)}</p>
            </div>
            <div>
              <h2>{standing(question, figures, all)}</h2>
              <p>
                {question.value(figures) !== null && question.note([figures])}
              </p>
              <StageSource line={question.source([job])} />
            </div>
          </div>
        </div>
        <Floor className="jobs-floor" topic={question.topic} two={two} />
      </div>
      <div className="rest job-rest">
        {career ? (
          <JobDetails career={career} jobs={jobs} side={side} {...actions} />
        ) : error ? (
          <section role="alert">
            <h2>The rest of this page did not load</h2>
            <p>{error}</p>
            <div className="acts">
              <button className="act" onClick={retry}>
                Try again
              </button>
            </div>
          </section>
        ) : (
          <section role="status">Loading the rest of this job…</section>
        )}
      </div>
    </>
  );
}

function JobDetails({
  career,
  jobs,
  side,
  onExplore,
  saved,
  onToggleSave,
}: { career: Career; jobs: CareerSummary[]; side: 0 | 1 } & Actions) {
  const { soc, title } = career;
  const guide = career.match_supported
    ? getCareerContent(soc, career.family)
    : null;
  const skills = guide?.hardSkills ?? career.skills;
  const near = career.hedges.flatMap(
    (hedge) => jobs.find((job) => job.soc === hedge.soc2020) ?? [],
  );
  const evidence = careerEvidence[soc];
  const demand = ukDemand(soc);
  const { salary, outlook, shortage } = evidence ?? {};
  const sources = [
    ...(career.sources ?? []).map(({ name, url }) => ({ label: name, url })),
    demand?.demandSource,
    shortage?.source,
    salary?.source,
    outlook?.source,
  ].filter(
    (source, i, all): source is Link =>
      !!source &&
      /^https:\/\//i.test(source.url) &&
      all.findIndex((other) => other?.url === source.url) === i,
  );

  return (
    <>
      <JobHistory career={career} side={side} />
      <section className="two">
        {guide && (
          <div>
            <h2>What you would do</h2>
            <List items={guide.dayToDay} />
          </div>
        )}
        {skills.length > 0 && (
          <div>
            <h2>Skills to practise</h2>
            <List items={skills} />
          </div>
        )}
        {guide && (
          <div>
            <h2>Courses to look at</h2>
            <ul>
              {guide.universities.map(({ name, course, url, nation }) => (
                <li key={url}>
                  <Outside to={{ label: course, url }} />, {name}, {nation}
                </li>
              ))}
            </ul>
            <p className="src">
              Examples, not rankings. Check dates, fees and entry requirements
              on each site.
            </p>
          </div>
        )}
        {near.length > 0 && (
          <div>
            <h2>Close to this job</h2>
            <ul>
              {near.map((job) => (
                <li key={job.soc}>
                  <a href={address("jobs", job.soc)}>{job.title}</a>,{" "}
                  {pounds(jobFigures(job).pay).toLowerCase()}
                </li>
              ))}
            </ul>
            <StageSource line={questions[1].source(near)} />
          </div>
        )}
        {guide && (
          <div>
            <h2>Try the work</h2>
            <p>{guide.firstSteps[0]}</p>
            <ul className="job-chances">
              {guide.opportunities.slice(0, 2).map((chance) => {
                const isSaved = saved.includes(chance.id);
                return (
                  <li key={chance.id}>
                    <div>
                      <Outside to={{ label: chance.title, url: chance.url }} />
                      <p className="src">
                        {chance.kind}, {chance.location}
                      </p>
                      <p>{chance.description}</p>
                    </div>
                    <button
                      className="push"
                      aria-label={
                        isSaved
                          ? `Remove ${chance.title} from my plan`
                          : `Save ${chance.title} to my plan`
                      }
                      aria-pressed={isSaved}
                      onClick={() => onToggleSave(chance.id)}
                    >
                      {isSaved ? "Saved" : "Save"}
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="src">
              Places to look, not confirmed openings. Check eligibility on each
              site.
            </p>
          </div>
        )}
        <div>
          <h2>Starting pay</h2>
          {salary ? (
            <>
              <p>
                {salary.role}: {pounds(salary.low)} for a starter,{" "}
                {pounds(salary.high)} with experience.
              </p>
              <p className="src">
                <Outside to={salary.source} />, checked 2026-10-18, a yearly
                guide. Not a graduate salary; the source does not say how many
                years of experience it means.
              </p>
            </>
          ) : (
            <p>
              No checked starting-pay guide is available for this job. The
              middle pay above is not a starting salary.
            </p>
          )}
          {soc === "5315" && (
            <p className="acts">
              <a
                className="act quiet"
                href="https://nationalcareers.service.gov.uk/job-profiles/plumber"
                target="_blank"
                rel="noreferrer"
              >
                See training routes
              </a>
            </p>
          )}
          <h2>UK demand</h2>
          <p>
            <b>{demand?.demand ?? "Not assessed"}</b>
            {shortage && `, ${shortage.label.toLowerCase()}`}
          </p>
          <p>
            {demand?.demandReason ??
              "The official 2025 assessment does not classify this job."}
          </p>
          {shortage && <p>{shortage.reason}</p>}
          <p className="src">
            <Outside to={demand?.demandSource ?? demandRelease} />
            {shortage && (
              <>
                ; <Outside to={shortage.source} />
              </>
            )}
            .
          </p>
        </div>
      </section>
      <section className="job-more">
        <h2>The evidence in full</h2>
        <p className="src">
          {career.sector}. UK job code (SOC 2020) {soc}. The figures describe
          everyone in this job, not every graduate of a subject.
        </p>
        <details>
          <summary>Sector outlook</summary>
          {outlook ? (
            <>
              <h3>{outlook.title}</h3>
              <p>{outlook.summary}</p>
              <h3>What drives demand</h3>
              <List items={outlook.drivers} />
              <h3>What is uncertain</h3>
              <List items={outlook.risks} />
              <p className="src">
                <Outside to={outlook.source} />. {outlook.period}.
              </p>
            </>
          ) : (
            <p>No checked outlook is available for this job.</p>
          )}
        </details>
        <JobStatistics soc={soc} />
        <JobMeasures career={career} />
        <details>
          <summary>Sources ({sources.length})</summary>
          <p>
            Pay leaves out the self-employed. Matches with older job codes are
            estimates, and the 2021 code change breaks the number of people into
            two periods. Outlooks keep their own years and region. Missing
            figures stay missing.
          </p>
          <ul>
            {sources.map((source) => (
              <li key={source.url}>
                <Outside to={source} />
              </li>
            ))}
          </ul>
          <Attributions
            adzuna={sources.some((source) => /adzuna/i.test(source.label))}
          />
        </details>
      </section>
      <section>
        <h2>{guide ? "Talk it through" : "Keep looking"}</h2>
        <div className="acts">
          {guide && (
            <>
              <button className="act" onClick={() => onExplore(career)}>
                Explore this career
              </button>
              <a className="act quiet" href={address("guides", soc)}>
                Ask the chatbot about {title}
              </a>
            </>
          )}
          <a className="act quiet" href={address("jobs")}>
            See all jobs
          </a>
        </div>
      </section>
    </>
  );
}

/** The chart draws a single job in the first colour, so on the blue side that colour becomes blue. */
const blueLine = { "--a": "var(--b)" } as CSSProperties;

function JobHistory({ career, side }: { career: Career; side: 0 | 1 }) {
  const { history } = career;
  const firstPaid = history.find((point) => point.pay_median_real !== null);
  return (
    <section className="job-history" style={side ? blueLine : undefined}>
      <h2>
        {firstPaid
          ? `Pay since ${firstPaid.year}, after inflation`
          : "Pay over the years"}
      </h2>
      <PayHistory careers={[career]} />
      {history.length > 0 && (
        <details>
          <summary>Pay at the time and people in the job, by year</summary>
          <table>
            <thead>
              <tr>
                <th scope="col">Year</th>
                <th scope="col">Pay at the time</th>
                <th scope="col">People</th>
              </tr>
            </thead>
            <tbody>
              {history.map(({ year, pay_median, jobs_k }) => (
                <tr key={year}>
                  <th scope="row">{year}</th>
                  <td>{pounds(pay_median)}</td>
                  <td>
                    {jobs_k === null
                      ? NOT_PUBLISHED
                      : wholeNumber(jobs_k * 1000)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="src">
            ONS, the same survey, not adjusted for inflation. Full-time
            employees, not self-employed people. ONS calls the numbers of people
            indicative. Job codes changed in 2021, so numbers of people before
            and after that year cannot be compared.
          </p>
        </details>
      )}
    </section>
  );
}
