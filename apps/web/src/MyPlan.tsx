import { lazy, useState } from "react";
import { examplePair } from "./comparePair";
import { allOpportunities, getCareerContent } from "./content";
import LatePage from "./LatePage";
import { jobFigures } from "./jobFigures";
import { isNearby } from "./Opportunities";
import { planPrioritySummary } from "./planDocument";
import { address } from "./routes";
import Floor from "./stage/Floor";
import { describeCrowds, questions } from "./stage/questions";
import Source from "./stage/Source";
import { NOT_PUBLISHED } from "./stage/words";
import type { Career, CareerSummary, Preferences } from "./types";
import { External } from "./ui";
import "./plan.css";

const CareerGuide = lazy(() =>
  import("./Guides").then(({ CareerGuide }) => ({ default: CareerGuide })),
);
const asSummary = ({ metrics, ...career }: Career): CareerSummary => ({
  soc: career.soc,
  title: career.title,
  sector: career.sector,
  pay: metrics.pay_median,
  jobs: metrics.jobs,
  trend: metrics.demand_trend,
  exposure: metrics.exposure,
  match_supported: true,
});
const figures = questions.filter((question) =>
  ["pay", "growth"].includes(question.topic),
);
const isLong = (title: string) => title.length > 24 || /\w{13}/.test(title);

export default function MyPlan({
  careers,
  prefs,
  update,
  isExample,
  onExport,
  onReset,
}: {
  careers: Career[];
  prefs: Preferences;
  isExample: boolean;
  update: (change: Partial<Preferences>) => void;
  onExport: () => void;
  onReset: () => void;
}) {
  const [primary, ...others] = careers;
  const content = getCareerContent(primary.soc, primary.family);
  const summary = asSummary(primary);
  const job = jobFigures(summary);
  const isBlue = (prefs.compare ?? examplePair)[1] === primary.soc;
  const two = isBlue ? ([null, job] as const) : ([job, null] as const);

  const steps = content.firstSteps
    .slice(0, 3)
    .map((text, i) => ({ id: `${primary.soc}-${i}`, text }));
  const done = steps.filter(({ id }) => prefs.checked.includes(id)).length;
  const saved = allOpportunities.filter(({ id }) => prefs.saved.includes(id));
  const tries = content.opportunities
    .filter((opportunity) => isNearby(opportunity, prefs))
    .slice(0, 3);

  return (
    <>
      <div className="beside plan-top">
        <div className="read">
          <h1 className={isLong(primary.title) ? "long" : ""}>
            {primary.title}
          </h1>
          <p className="intro">Your plan, saved in this browser only.</p>
          {!prefs.completed && (
            <p className="src plan-interest">{planPrioritySummary(prefs)}</p>
          )}
          <div className="plan-steps">
            <h2>Do these first</h2>
            <ol className="steps">
              {steps.map(({ id, text }) => (
                <li key={id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={prefs.checked.includes(id)}
                      onChange={(event) =>
                        update({
                          checked: event.target.checked
                            ? [...prefs.checked, id]
                            : prefs.checked.filter((other) => other !== id),
                        })
                      }
                    />
                    <span>{text}</span>
                  </label>
                </li>
              ))}
            </ol>
            <p className="plan-count" role="status">
              {done} of {steps.length} done
            </p>
          </div>
        </div>
        <Floor
          className="plan-floor"
          topic="plan"
          two={two}
          done={done / steps.length}
          label={`${describeCrowds("plan", two)} ${done} of ${steps.length} steps done.`}
        >
          <p>
            The dark piece is you. Each step you tick moves it closer to the
            crowd.
          </p>
        </Floor>
      </div>

      <div className="rest plan-rest">
        <section className="two">
          <div>
            <h2>Try the work</h2>
            {tries.length ? (
              <ul>
                {tries.map((opportunity) => (
                  <li key={opportunity.id}>
                    <External href={opportunity.url}>
                      {opportunity.title}
                    </External>
                    <br />
                    {opportunity.description}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nothing is listed near you for this job yet.</p>
            )}
            <a className="push" href={address("opportunities")}>
              See all opportunities
            </a>
          </div>
          <div>
            <h2>Courses to look at</h2>
            {content.universities.length ? (
              <ul>
                {content.universities.map(({ name, course, url }) => (
                  <li key={url}>
                    <External href={url}>{course}</External>, {name}
                  </li>
                ))}
              </ul>
            ) : (
              <p>
                A university degree is not the usual first step for this job.
              </p>
            )}
            <p className="src">
              Examples, not rankings. Check dates and entry requirements on each
              site.
            </p>
            <a className="push" href={address("path")}>
              See your pathway, year by year
            </a>
          </div>
        </section>

        <section>
          <h2>The figures</h2>
          <div className="two plan-pair">
            {figures.map((question) => {
              const text = question.text(job);
              return (
                <div key={question.topic}>
                  <span className={text === NOT_PUBLISHED ? "num text" : "num"}>
                    {text}
                  </span>
                  <p className="cap">{question.caption(job)}</p>
                  <Source line={question.source([summary])} />
                </div>
              );
            })}
          </div>
          <p className="src">
            The pathway and first steps are examples to check, not a prediction.
          </p>
          <div className="acts">
            <a className="act quiet" href={address("jobs", primary.soc)}>
              See all the figures
            </a>
            <a className="act quiet" href={address("evidence")}>
              Where the numbers come from
            </a>
          </div>
        </section>

        <section className="two">
          <div>
            <h2>
              <label htmlFor="plan-note">Your notes</label>
            </h2>
            <textarea
              id="plan-note"
              rows={5}
              maxLength={2000}
              value={prefs.notes[primary.soc] ?? ""}
              onChange={(event) =>
                update({
                  notes: { ...prefs.notes, [primary.soc]: event.target.value },
                })
              }
              placeholder="Why is this job worth exploring? What do you want to find out?"
            />
            <p className="src">Your download includes these notes.</p>
          </div>
          <div>
            <h2>Your other choices</h2>
            {others.length ? (
              <ul className="plan-rows">
                {others.map(({ soc, title }) => (
                  <li key={soc}>
                    <a href={address("jobs", soc)}>{title}</a>
                  </li>
                ))}
              </ul>
            ) : (
              <p>You have not chosen another job yet.</p>
            )}
            <a
              className="push"
              href={address(prefs.completed ? "matches" : "jobs")}
            >
              {prefs.completed ? "Change your choices" : "Look at other jobs"}
            </a>
          </div>
        </section>

        <section className="plan-ask">
          <h2>Ask about this career</h2>
          <LatePage part="The chatbot">
            <CareerGuide key={primary.soc} career={primary} embedded />
          </LatePage>
        </section>

        {saved.length > 0 && (
          <section>
            <h2>Saved opportunities</h2>
            <ul className="plan-rows">
              {saved.map(({ id, url, title, location, kind }) => (
                <li key={id}>
                  <div>
                    <External href={url}>{title}</External>
                    <p className="src">
                      {location}, {kind.toLowerCase()}
                    </p>
                  </div>
                  <button
                    className="push"
                    aria-label={`Remove saved ${title}`}
                    onClick={() =>
                      update({
                        saved: prefs.saved.filter((other) => other !== id),
                      })
                    }
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Keeping isExample={isExample} onExport={onExport} onReset={onReset} />
      </div>
    </>
  );
}

function Keeping({
  isExample,
  onExport,
  onReset,
}: {
  isExample: boolean;
  onExport: () => void;
  onReset: () => void;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <section>
      <h2>Keep it or clear it</h2>
      <p className="plan-words">
        Your choices, notes and progress stay in this browser. They are not
        synced to an account. The download is a readable file you can share or
        print as PDF.
      </p>
      <div className="acts">
        <button className="act" onClick={onExport}>
          Download plan
        </button>
        <button
          className="act quiet"
          aria-expanded={asking}
          onClick={() => setAsking(true)}
        >
          Clear saved plan
        </button>
      </div>
      {asking && (
        <div className="plan-confirm" role="alert">
          <p className="plan-words">
            {isExample
              ? "Clear Amira’s example from this browser? If you made your own plan, it comes back."
              : "Clear your choices, answers, notes, progress and saved opportunities from this browser?"}
          </p>
          <div className="acts">
            <button
              className="act quiet"
              autoFocus
              onClick={() => setAsking(false)}
            >
              Keep plan
            </button>
            <button className="act quiet" onClick={onReset}>
              Clear this plan
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function NoPlan({
  completed,
  onTalk,
}: {
  completed: boolean;
  onTalk: () => void;
}) {
  return (
    <div className="beside plan-top">
      <div className="read">
        <h1>No plan yet</h1>
        <p className="intro">
          Open a job and press “Plan this career”. Your plan then shows what to
          do first.
        </p>
        <div className="acts">
          <a className="act" href={address("discover")}>
            Compare two jobs
          </a>
          <a className="act quiet" href={address("jobs")}>
            See all jobs
          </a>
          {completed ? (
            <a className="act quiet" href={address("matches")}>
              Choose from your matches
            </a>
          ) : (
            <button className="act quiet" onClick={onTalk}>
              Find jobs with a few questions
            </button>
          )}
        </div>
      </div>
      <Floor
        className="plan-floor"
        topic="plan"
        two={[null, null]}
        done={0.5}
        label="One dark piece alone on the floor."
      >
        <p>The dark piece is you.</p>
      </Floor>
    </div>
  );
}
