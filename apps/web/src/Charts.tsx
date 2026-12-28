import { useState, type PointerEvent } from "react";
import { historySegments } from "./historySegments";
import { evidencePriceLabel } from "./planDocument";
import Source from "./stage/Source";
import { publishers } from "./stage/sourceLine";
import { NOT_PUBLISHED, pounds, shortPounds } from "./stage/words";
import type { Career, HistoryPoint } from "./types";
import "./charts.css";

export const money = (v: number | null | undefined) =>
  v == null
    ? "Not available"
    : new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: "GBP",
        maximumFractionDigits: 0,
      }).format(v);
export const percent = (v: number | null | undefined) =>
  v == null ? "Not available" : `${v > 0 ? "+" : ""}${(v * 100).toFixed(1)}%`;

const measures = {
  pay_median_real: "Pay after inflation",
  pay_median: "Pay at the time",
  jobs_k: "People",
};
type Measure = keyof typeof measures;
const colours = ["orange", "blue", "ink"];

const thousands = (value: number | null) =>
  value === null
    ? NOT_PUBLISHED
    : `${value.toLocaleString("en-GB")}${value ? "k" : ""}`;

/** The top of the axis and the space between its lines, in round numbers. */
function scaleFor(most: number) {
  const power = 10 ** Math.floor(Math.log10(most));
  const step =
    [0.2, 0.5, 1, 2, 5].map((n) => n * power).find((n) => most / n <= 5) ??
    power;
  return { step, top: Math.ceil(most / step) * step };
}

/** Pay or head count by year, one line for each of up to three jobs. */
export function SalaryChart({
  careers,
  compact = false,
}: {
  careers: Career[];
  compact?: boolean;
}) {
  const [measure, setMeasure] = useState<Measure>("pay_median_real");
  const [pointed, setPointed] = useState<number | null>(null);
  const points = careers.flatMap((career) => career.history);
  const known = points
    .map((point) => point[measure])
    .filter((value) => value !== null);
  const years = [...new Set(points.map((point) => point.year))].sort();
  if (!known.length || years.length < 2)
    return <p>No history is published for this job yet.</p>;

  const isPay = measure !== "jobs_k";
  const [first, last] = [years[0], years[years.length - 1]];
  const { step, top } = scaleFor(Math.max(...known));
  const inRange = (year: number) => Math.max(first, Math.min(last, year));
  const x = (year: number) => ((year - first) / (last - first)) * 100;
  const y = (value: number) => 100 - (value / top) * 100;
  const chosen = pointed ?? last;
  const at = (career: Career, year: number) =>
    career.history.find((point) => point.year === year)?.[measure] ?? null;
  const say = isPay ? pounds : thousands;

  const has = (flag: string) =>
    points.some((point) => point.flags.includes(flag));
  const mixedCodes = has("bridged_low_purity");
  const indicative = careers.some(({ metrics, jobs_observation }) =>
    [metrics.jobs, jobs_observation].some((metric) =>
      metric?.flags.includes("ons_indicative_counts"),
    ),
  );
  const codeChange = first < 2021 && last >= 2021 && (!isPay || mixedCodes);
  const prices = evidencePriceLabel(careers[0]);
  const meaning = {
    pay_median_real: `Middle yearly pay in ${prices}`,
    pay_median: "Middle yearly pay in the money of each year",
    jobs_k: "Full-time employees, in thousands",
  }[measure];

  const pointAt = (event: PointerEvent<HTMLElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const share = (event.clientX - left) / width;
    setPointed(inRange(Math.round(first + share * (last - first))));
  };
  const line = (segment: HistoryPoint[]) => {
    const spots = segment.map(
      (point) => `${x(point.year)} ${y(point[measure]!)}`,
    );
    // A year on its own still needs a line to itself, or it would not show.
    return `M${spots[0]}L${spots.join("L")}`;
  };

  return (
    <div className={compact ? "history small" : "history"}>
      <div className="choices" role="group" aria-label="What the chart shows">
        {(Object.keys(measures) as Measure[]).map((name) => (
          <button
            key={name}
            aria-pressed={measure === name}
            onClick={() => setMeasure(name)}
          >
            {measures[name]}
          </button>
        ))}
      </div>
      <p>{meaning}.</p>
      <div className="history-key" aria-live="polite">
        <b>{chosen}</b>
        {careers.map((career, i) => (
          <span key={career.soc}>
            <i className={colours[i]} />
            {career.title} <b>{say(at(career, chosen))}</b>
          </span>
        ))}
      </div>
      <div
        className="history-chart"
        tabIndex={0}
        role="group"
        aria-label={`${meaning}, ${first} to ${last}. Use the left and right arrow keys to read a year.`}
        onKeyDown={(event) => {
          const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
          if (!move) return;
          event.preventDefault();
          setPointed(inRange(chosen + move));
        }}
        onPointerDown={pointAt}
        onPointerMove={pointAt}
        onPointerLeave={() => setPointed(null)}
      >
        {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => (
          <span
            key={i}
            className="history-level"
            style={{ top: `${y(i * step)}%` }}
          >
            {isPay ? shortPounds(i * step) : thousands(i * step)}
          </span>
        ))}
        {years
          .filter((year) => (last - year) % 6 === 0)
          .map((year) => (
            <span
              key={year}
              className="history-year"
              style={{ left: `${x(year)}%` }}
            >
              {year}
            </span>
          ))}
        {codeChange && (
          <span className="history-change" style={{ left: `${x(2020.5)}%` }}>
            New job codes
          </span>
        )}
        <span className="history-now" style={{ left: `${x(chosen)}%` }} />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {careers.map((career, i) =>
            historySegments(career.history, measure).map((segment) => (
              <path
                key={`${career.soc} ${segment[0].year}`}
                className={`${colours[i]} ${
                  segment[segment.length - 1].flags.some((flag) =>
                    flag.startsWith("bridged_"),
                  )
                    ? "estimate"
                    : ""
                }`}
                d={line(segment)}
              />
            )),
          )}
        </svg>
        {careers.map((career, i) => {
          const value = at(career, chosen);
          return (
            value !== null && (
              <i
                key={career.soc}
                className={`history-dot ${colours[i]}`}
                style={{ left: `${x(chosen)}%`, top: `${y(value)}%` }}
              />
            )
          );
        })}
      </div>
      <Source
        line={{
          origins: [
            {
              ...publishers.ons_ashe_t14,
              period: `${first} to ${last}`,
              status: "preliminary",
            },
          ],
          notes: [
            "Full-time employees only, not self-employed people.",
            ...(isPay
              ? [
                  "Dotted years before 2021 are estimates matched from older job codes.",
                  mixedCodes
                    ? "Some older codes mixed several jobs, so those years may not describe the job well."
                    : "",
                  "COVID distorted 2020. 2025 is provisional.",
                  measure === "pay_median_real"
                    ? `Inflation is taken out with ${careers[0].evidence_metadata?.price_base ?? "ONS CPIH"}.`
                    : "",
                ]
              : [
                  "These are jobs people hold, not vacancies.",
                  "Dotted years use older job codes. Compare the trend before or after the change in 2021, not across it.",
                  indicative
                    ? "ONS says its job counts are indicative, not accurate estimates."
                    : "",
                ]),
          ].filter(Boolean),
        }}
      />
      {!compact && (
        <details>
          <summary>Read the chart as a table</summary>
          <div className="table-scroll">
            <table>
              <caption>{meaning}</caption>
              <thead>
                <tr>
                  <th scope="col">Year</th>
                  {careers.map((career) => (
                    <th scope="col" key={career.soc}>
                      {career.title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {years.map((year) => (
                  <tr key={year}>
                    <th scope="row">{year}</th>
                    {careers.map((career) => (
                      <td key={career.soc}>{say(at(career, year))}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}
