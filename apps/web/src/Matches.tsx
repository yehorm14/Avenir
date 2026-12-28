import { useEffect, useRef, useState } from "react";
import CareerDetail from "./CareerDetail";
import { jobFigures } from "./jobFigures";
import { address } from "./routes";
import Floor from "./stage/Floor";
import GlassRow, { useCrowdPictures } from "./stage/GlassRow";
import type { JobPair } from "./stage/job";
import { questions } from "./stage/questions";
import Source from "./stage/Source";
import { initial } from "./store";
import type { Career, Page, Preferences } from "./types";
import { JobNames, Notice } from "./ui";
import { useCatalogue } from "./useCatalogue";
import "./quiz.css";

const words = questions.map((question) => question.word);
const emptyPlaces = [
  "Your first choice",
  "A second possibility",
  "Keep a third door open",
];
const weightNames = [
  ["pay", "Pay", "The earning potential of the career"],
  ["interest", "Interest", "How closely it fits your answers"],
  ["need", "Growth", "A signal from recent employment trends"],
] as const;

const outOf100 = (score: number | null | undefined) =>
  typeof score === "number" ? Math.round(score) : "not available";

/** Shares of 100. With every weight at zero, all three count the same, as they do in the ranking. */
function shareOf(weights: Preferences["weights"], key: keyof typeof weights) {
  const total = weights.pay + weights.interest + weights.need;
  return Math.round(total ? (weights[key] / total) * 100 : 100 / 3);
}

function headingFor(discovery: Preferences["discovery"]) {
  if (discovery?.targetSoc) return "Your idea and your best match";
  if (discovery?.referenceSoc)
    return "A job close to your idea, and your best match";
  return "These two fit you best";
}

const readableNotice = (notice: string) =>
  notice.startsWith("Development split")
    ? "Interest matching is preliminary. Treat these as starting points to explore, not a verdict about you."
    : notice;

/** What the page says before any quiz or conversation. */
export function NoMatches({ onTalk }: { onTalk: () => void }) {
  return (
    <div className="beside">
      <div className="read">
        <Notice
          title="No matches yet"
          text="Answer a few questions and Avenir finds jobs worth exploring."
        >
          <a className="act" href={address("quiz")}>
            Take the quiz
          </a>
          <button className="act quiet" onClick={onTalk}>
            Answer in your own words
          </button>
          <a className="act quiet" href={address("jobs")}>
            See all jobs
          </a>
        </Notice>
      </div>
      <Floor className="quiz-floor" topic="plan" two={[null, null]} done={0.5}>
        <p>This is you. Your closest jobs join you when you answer.</p>
      </Floor>
    </div>
  );
}

/** The best two jobs first, then the ones after them, then the controls that change the order. */
export default function Matches({
  prefs,
  matches,
  selected,
  ranking,
  error,
  onRetry,
  choose,
  update,
  go,
}: {
  prefs: Preferences;
  matches: Career[];
  selected: Career[];
  ranking: boolean;
  error: string;
  onRetry: () => void;
  choose: (career: Career) => void;
  update: (change: Partial<Preferences>) => void;
  go: (page: Page) => void;
}) {
  const { discovery } = prefs;
  const [topic, setTopic] = useState(0);
  const [inspected, setInspected] = useState<Career | null>(null);
  const catalogue = useCatalogue();

  const onFloor = [
    ...new Set([...selected, ...matches].map((job) => job.soc)),
  ].slice(0, 2);
  const jobs = onFloor.flatMap(
    (soc) => catalogue.jobs?.find((job) => job.soc === soc) ?? [],
  );
  const two: JobPair =
    jobs.length === 2
      ? [jobFigures(jobs[0]), jobFigures(jobs[1])]
      : [null, null];
  const [first, second] = two;
  const picture = useCrowdPictures(two);
  const question = questions[topic];
  const closest = matches.slice(0, 2).map((job) => job.soc);
  const chosen = onFloor.filter((soc) => prefs.selected.includes(soc)).length;
  const ownChoices =
    chosen > 0 && onFloor.some((soc) => !closest.includes(soc))
      ? chosen > 1
        ? "Your first two choices"
        : "Your choice and your closest job"
      : "";

  const retry = (
    <button className="act" onClick={onRetry}>
      Try again
    </button>
  );
  if (!matches.length)
    return (
      <div className="read" aria-busy={ranking}>
        {error ? (
          <div className="result-error" role="alert">
            <p>{error}</p>
            {retry}
          </div>
        ) : (
          <p className="wait" role="status">
            Finding your closest jobs…
          </p>
        )}
      </div>
    );

  const actions = (job: Career) => {
    const place = prefs.selected.indexOf(job.soc);
    return (
      <>
        <button
          className="push"
          aria-label={`Why this could fit: ${job.title}`}
          onClick={() => setInspected(job)}
        >
          Why this could fit
        </button>
        <button
          className={place < 0 ? "act quiet" : "act"}
          aria-label={
            place < 0
              ? `Choose ${job.title}`
              : `Choice ${place + 1}, ${job.title}`
          }
          aria-pressed={place >= 0}
          onClick={() => choose(job)}
        >
          {place < 0 ? "Choose" : `Choice ${place + 1}`}
        </button>
      </>
    );
  };
  return (
    <div className="beside result">
      <div className="read" aria-busy={ranking}>
        {error && (
          <div className="result-error">
            <p>The result below is the old one. {error}</p>
            {retry}
          </div>
        )}
        <h1>{headingFor(discovery)}</h1>
        <div className="two fits">
          {matches.slice(0, 2).map((job) => {
            const side = onFloor.indexOf(job.soc);
            return (
              <div key={job.soc}>
                <i
                  className={`stage-piece ${["orange", "blue"][side] ?? ""}`}
                />
                <h2>
                  <a href={address("jobs", job.soc)}>{job.title}</a>
                </h2>
                <b className="num">{outOf100(job.fit)}</b>
                <p className="cap">interest score out of 100</p>
                <p className="cap">
                  <b>{outOf100(job.score)}</b> balance out of 100
                </p>
                <div className="fit-actions">{actions(job)}</div>
              </div>
            );
          })}
        </div>
        <p className="intro">
          {ranking
            ? "Updating the result…"
            : "Balance mixes interest, pay and growth."}{" "}
          <a
            href="#balance"
            onClick={(event) => {
              event.preventDefault();
              document.getElementById("balance")?.focus();
            }}
          >
            Change what counts most
          </a>
        </p>
        {discovery?.summary && <p className="intro">{discovery.summary}</p>}
        {discovery?.summary &&
          discovery.notices?.map((notice) => (
            <p className="src" key={notice}>
              {readableNotice(notice)}
            </p>
          ))}
      </div>

      <Floor
        className="quiz-floor"
        topic={first ? question.topic : "plan"}
        two={two}
        done={0.5}
        above={
          <>
            {ownChoices && <p className="whose">{ownChoices}</p>}
            <JobNames two={two} />
          </>
        }
      >
        {catalogue.error && (
          <p role="alert">
            {catalogue.error}{" "}
            <button className="push" onClick={catalogue.retry}>
              Try again
            </button>
          </p>
        )}
        <button
          className="act"
          disabled={onFloor.length < 2}
          onClick={() => {
            update({ compare: [onFloor[0], onFloor[1]] });
            go("discover");
          }}
        >
          Compare these two
        </button>
      </Floor>

      <div className="read result-more">
        <GlassRow
          className="in-text"
          label="What the crowds show"
          choices={words}
          index={topic}
          picture={picture}
          onPass={setTopic}
          onChoose={setTopic}
        />
        {first && second && (
          <div aria-live="polite">
            <h2 className="finding">{question.finding(first, second)}</h2>
            <p>{question.note([first, second])}</p>
            <Source line={question.source(jobs)} />
          </div>
        )}

        <h2>Next closest</h2>
        <ul className="all">
          {matches.slice(2, 7).map((job) => (
            <li key={job.soc}>
              <a href={address("jobs", job.soc)}>{job.title}</a>
              <span>
                Interest {outOf100(job.fit)}, balance {outOf100(job.score)}
              </span>
              <div className="fit-actions">{actions(job)}</div>
            </li>
          ))}
        </ul>
        <div className="acts">
          {discovery?.summary ? (
            <button className="act quiet" onClick={() => go("conversation")}>
              Edit your answers
            </button>
          ) : (
            <>
              <button
                className="act quiet"
                onClick={() => {
                  update({ step: 0 });
                  go("quiz");
                }}
              >
                Edit your answers
              </button>
              <button
                className="act quiet"
                onClick={() => {
                  update({ answers: {}, step: 0, completed: false });
                  go("quiz");
                }}
              >
                Start again
              </button>
            </>
          )}
        </div>

        <h2 id="balance" tabIndex={-1}>
          What matters to you?
        </h2>
        <p role="status">
          {ranking
            ? "Updating the order above…"
            : error
              ? "The order above does not follow these yet."
              : "There isn’t one right balance. The order above follows these three."}
        </p>
        {error && !ranking && (
          <div className="result-error" role="alert">
            <p>{error}</p>
            {retry}
          </div>
        )}
        {weightNames.map(([key, name, detail]) => (
          <label className="weight" key={key}>
            <b>{name}</b>
            <output>{shareOf(prefs.weights, key)}%</output>
            <input
              aria-label={`${name} weight`}
              aria-valuetext={`${shareOf(prefs.weights, key)}% of the balance`}
              type="range"
              min="0"
              max="100"
              step="5"
              value={prefs.weights[key]}
              onChange={(event) =>
                update({
                  weights: {
                    ...prefs.weights,
                    [key]: Number(event.target.value),
                  },
                })
              }
            />
            <span className="src">{detail}</span>
          </label>
        ))}
        <button
          className="push"
          onClick={() => update({ weights: initial.weights })}
        >
          Reset balance
        </button>

        <Choices selected={selected} update={update} />
        <div className="acts">
          <button
            className="act"
            disabled={selected.length !== 3 || ranking}
            onClick={() => go("path")}
          >
            Build my pathway
          </button>
        </div>
        <p className="src">
          {selected.length === 3
            ? "Your choices can change. Your plan grows with you."
            : `Choose ${3 - selected.length} more ${selected.length === 2 ? "job" : "jobs"} to continue.`}
        </p>
      </div>
      {inspected && (
        <CareerDetail
          career={inspected}
          selected={prefs.selected}
          onChoose={choose}
          onClose={() => setInspected(null)}
        />
      )}
    </div>
  );
}

function Choices({
  selected,
  update,
}: {
  selected: Career[];
  update: (change: Partial<Preferences>) => void;
}) {
  const [said, setSaid] = useState("");
  const list = useRef<HTMLOListElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef<string | null>(null);
  const socs = selected.map((job) => job.soc);
  // The focus goes along with the job that moved.
  useEffect(() => {
    if (moved.current)
      list.current
        ?.querySelector<HTMLElement>(`[data-move="${moved.current}"]`)
        ?.focus();
    moved.current = null;
  }, [socs.join()]);

  const move = (from: number, by: 1 | -1) => {
    const to = from + by;
    if (!selected[to]) return;
    const next = [...socs];
    [next[from], next[to]] = [next[to], next[from]];
    moved.current = `${socs[from]} ${by}`;
    setSaid(`${selected[from].title} is now choice ${to + 1}.`);
    update({ selected: next });
  };
  const remove = (job: Career) => {
    setSaid(`${job.title} removed from your choices.`);
    update({ selected: socs.filter((soc) => soc !== job.soc) });
    heading.current?.focus();
  };
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        Your three choices
      </h2>
      <p>
        The first choice becomes your main plan. Your choices stay here until
        you remove or replace them.
      </p>
      <ol className="ranked-choices" ref={list}>
        {emptyPlaces.map((empty, i) => {
          const job = selected[i];
          if (!job)
            return (
              <li key={empty}>
                <span>{i + 1}</span> <span>{empty}</span>
              </li>
            );
          return (
            <li key={job.soc}>
              <b>{i + 1}</b> <b>{job.title}</b>
              <div>
                {([-1, 1] as const).map((by) => (
                  <button
                    key={by}
                    className="push"
                    data-move={`${job.soc} ${by}`}
                    aria-label={`Move ${job.title} ${by < 0 ? "up" : "down"}`}
                    aria-disabled={!selected[i + by]}
                    onClick={() => move(i, by)}
                  >
                    {by < 0 ? "Move up" : "Move down"}
                  </button>
                ))}
                <button
                  className="push"
                  aria-label={`Remove ${job.title} from your choices`}
                  onClick={() => remove(job)}
                >
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="sr-only" role="status">
        {said}
      </p>
    </>
  );
}
