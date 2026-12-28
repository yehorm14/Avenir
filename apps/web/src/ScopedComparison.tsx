import { useEffect, useId, useState } from "react";
import DecisionReview from "./DecisionReview";
import { value } from "./careerValue";
import { isRelativeDemand } from "./planDocument";
import { address } from "./routes";
import { api } from "./store";
import { pounds, signedPercent } from "./stage/words";
import type { Career, Weights } from "./types";

type Result = {
  key: string;
  careers?: Career[];
  error?: string;
};
const presets = [
  { label: "Only growth", pay: 0 },
  { label: "Both the same", pay: 50 },
  { label: "Only pay", pay: 100 },
];

const figuresOf = (career: Career) => {
  const trend = value(career, "demand_trend");
  return `middle pay ${pounds(value(career, "pay_median")).toLowerCase()}, growth ${
    trend === null ? "not published" : `${signedPercent(trend)} a year`
  }${isRelativeDemand(career.metrics.demand_trend) ? " against the typical job" : ""}`;
};

/** Orders the careers of a subject by how much pay and past growth matter to the visitor. */
export default function ScopedComparison({
  careers,
  tags,
  nation,
  onPlan,
}: {
  careers: Career[];
  tags: string[];
  nation: string;
  onPlan: (career: Career, weights: Weights) => void;
}) {
  const id = useId();
  const [pay, setPay] = useState(50);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const socs = careers.map((career) => career.soc).join(",");
  const requestKey = `${socs}:${pay}:${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      api<{ results: Career[] }>(
        "matches",
        { tags: [], weights: { pay, interest: 0, need: 100 - pay } },
        controller.signal,
      )
        .then((response) => {
          if (controller.signal.aborted) return;
          if (!Array.isArray(response.results))
            throw new Error("The comparison was incomplete. Please try again.");
          const supported = new Set(socs.split(","));
          setResult({
            key: requestKey,
            careers: response.results.filter((career) =>
              supported.has(career.soc),
            ),
          });
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setResult({
            key: requestKey,
            error:
              error instanceof Error
                ? error.message
                : "The comparison could not load. Please try again.",
          });
        });
    }, 150);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [requestKey, pay, socs]);

  // A changed priority or subject hides the previous result immediately.
  const current = result?.key === requestKey ? result : null;
  const ranked = current?.careers ?? [];
  const top = ranked.find((career) => career.score != null);
  const tied =
    top &&
    ranked.some((career) => career !== top && career.score === top.score);

  return (
    <>
      <h2>What matters more to you?</h2>
      <div className="subject-weights">
        <label htmlFor={`${id}pay`}>
          <span>Growth {100 - pay}%</span>
          <span>Pay {pay}%</span>
        </label>
        <input
          id={`${id}pay`}
          type="range"
          min={0}
          max={100}
          step={5}
          value={pay}
          aria-valuetext={`${pay}% pay, ${100 - pay}% growth`}
          aria-describedby={`${id}note`}
          onChange={(event) => setPay(Number(event.target.value))}
        />
        <div
          className="subject-presets"
          role="group"
          aria-label="Quick choices"
        >
          {presets.map((preset) => (
            <button
              key={preset.label}
              className="push"
              aria-pressed={pay === preset.pay}
              onClick={() => setPay(preset.pay)}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <p id={`${id}note`} className="src">
          Growth is history, not a forecast. Pay is the middle of everyone in
          the job, not starting pay.
        </p>
      </div>

      <div className="subject-result" aria-live="polite" aria-busy={!current}>
        {!current && <p>Comparing the jobs…</p>}
        {current?.error && (
          <div role="alert">
            <p>{current.error} The figures above still work.</p>
            <button
              className="push"
              onClick={() => setAttempt((count) => count + 1)}
            >
              Try again
            </button>
          </div>
        )}
        {current?.careers && !top && (
          <p>
            Not enough figures are published to suggest a first job for these
            weights. Open the jobs above instead.
          </p>
        )}
        {top && (
          <>
            <h3>
              {tied ? "Joint first: " : "Look at this first: "}
              {top.title}
            </h3>
            <ol className="all">
              {ranked.map((career) => (
                <li key={career.soc}>
                  <div>
                    <a href={address("jobs", career.soc)}>{career.title}</a>
                    <p className="src">{figuresOf(career)}</p>
                  </div>
                  <span>
                    {career.score == null
                      ? "No index"
                      : `${career.score.toFixed(1)} out of 100`}
                  </span>
                </li>
              ))}
            </ol>
            <div className="acts">
              <button
                className="act"
                onClick={() =>
                  onPlan(top, { pay, interest: 0, need: 100 - pay })
                }
              >
                Plan this career
              </button>
            </div>
          </>
        )}
      </div>
      <details>
        <summary>How this comparison works</summary>
        <p>
          Each job gets a place among 20 careers for pay and for past growth.
          Your weights combine the two places into an index out of 100. This
          page keeps only the jobs of this subject, in the same order. The index
          is not a probability or a forecast. A missing figure is left out, not
          counted as zero. Jobs with the same index keep the order of the
          service.
        </p>
        <p>
          Your interests are not used here. ONS figures cover employees, not the
          self-employed. Growth compares a job with the typical job, so a job
          can be above zero while its number of people falls.
        </p>
        <p>
          AI exposure is left out of the index. It estimates which tasks AI
          could affect, not the chance of losing a job. All figures are
          preliminary.
        </p>
      </details>
      {top && (
        <DecisionReview tags={tags} firstIdea={top.title} nation={nation} />
      )}
    </>
  );
}
