import { useState, type PointerEvent } from "react";
import { historySegments } from "./historySegments";
import { evidencePriceLabel } from "./planDocument";
import Source from "./stage/Source";
import { publishers } from "./stage/sourceLine";
import { NOT_PUBLISHED, pounds, shortPounds, wholeNumber } from "./stage/words";
import type { Career, HistoryPoint } from "./types";
import "./payHistory.css";

const measures = {
  pay_median_real: "Pay after inflation",
  pay_median: "Pay at the time",
  jobs_k: "People",
};
type Measure = keyof typeof measures;
const colours = ["orange", "blue", "ink"];

const people = (thousands: number | null) =>
  wholeNumber(thousands === null ? null : thousands * 1000);
const shortPeople = (thousands: number) =>
  thousands ? `${thousands.toLocaleString("en-GB")}k` : "0";
const isEstimate = ({ flags }: HistoryPoint) =>
  flags.some((flag) => flag.startsWith("bridged_"));
const listed = (items: (string | number)[]) =>
  items.join(", ").replace(/, ([^,]*)$/, " and $1");

/** The top of the axis and the space between its lines, in round numbers. */
function scaleFor(most: number) {
  const power = 10 ** Math.floor(Math.log10(most));
  const step =
    [0.2, 0.5, 1, 2, 5].map((n) => n * power).find((n) => most / n <= 5) ??
    power;
  return { step, top: Math.ceil(most / step) * step };
}

/** The one chart of pay over the years, for one to three jobs. The first is orange, the second blue. */
export default function PayHistory({
  careers,
  side = 0,
  withMeasures = false,
}: {
  careers: Career[];
  /** 1 draws a single job in blue, for a job that stands on the blue side. */
  side?: 0 | 1;
  /** Also offers pay before inflation and the number of people. */
  withMeasures?: boolean;
}) {
  const [measure, setMeasure] = useState<Measure>("pay_median_real");
  const [pointed, setPointed] = useState<number | null>(null);
  const isPay = measure !== "jobs_k";
  const known = careers.map((career) =>
    career.history.filter((point) => point[measure] !== null),
  );
  const points = known.flat();
  const missing = careers.filter((_, i) => !known[i].length);
  const notPublished = missing.length > 0 && (
    <p>
      No {isPay ? "pay history" : "number of people"} is published for{" "}
      {missing.map((career) => career.title).join(" or ")}.
    </p>
  );
  const choices = withMeasures && (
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
  );
  if (!points.length)
    return (
      <div className="pay-history">
        {careers.some(({ history }) => history.length) && choices}
        {notPublished}
      </div>
    );

  const yearsKnown = points.map((point) => point.year);
  const [first, last] = [Math.min(...yearsKnown), Math.max(...yearsKnown)];
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  // The table also names the years without a figure that the chart leaves out.
  const recorded = [
    ...new Set(careers.flatMap(({ history }) => history.map((p) => p.year))),
  ].sort((a, b) => a - b);
  const { step, top } = scaleFor(
    Math.max(...points.map((point) => point[measure]!)),
  );
  const x = (year: number) => ((year - first) / (last - first || 1)) * 100;
  const y = (value: number) => 100 - (value / top) * 100;
  const inRange = (year: number) => Math.max(first, Math.min(last, year));
  const chosen = inRange(pointed ?? last);
  const pointOf = (i: number, year: number) =>
    known[i].find((point) => point.year === year);
  const say = isPay ? pounds : people;
  const colour = (i: number) => colours[careers.length > 1 ? i : side];

  const has = (flag: string) =>
    points.some((point) => point.flags.includes(flag));
  const provisional = years.filter((year) =>
    points.some(
      (point) => point.year === year && point.flags.includes("provisional"),
    ),
  );
  const hasEstimates = points.some(isEstimate);
  const indicative = careers.some(({ metrics, jobs_observation }) =>
    [metrics?.jobs, jobs_observation].some((metric) =>
      metric?.flags.includes("ons_indicative_counts"),
    ),
  );
  const codeChange = !isPay && first < 2021 && last >= 2021;
  const prices = evidencePriceLabel(careers[0]);
  const meaning = {
    pay_median_real: `Middle pay in ${prices}`,
    pay_median: "Middle pay in the money of each year",
    jobs_k: "Full-time employees",
  }[measure];
  const notes = isPay
    ? [
        measure === "pay_median_real"
          ? `${meaning} (${careers[0].evidence_metadata?.price_base ?? "ONS CPIH"}).`
          : `${meaning}, not adjusted for inflation.`,
        "Full-time employees, not self-employed people.",
        hasEstimates ? "Dotted years are estimates from older job codes." : "",
        has("bridged_low_purity")
          ? "Some older codes mixed several jobs, so those years may not describe the job well."
          : "",
        has("covid_year") ? "COVID distorted 2020." : "",
      ]
    : [
        "Full-time employees, not self-employed people. These are jobs people hold, not vacancies.",
        codeChange
          ? "Job codes changed in 2021, so numbers before and after that year cannot be compared."
          : "",
        indicative
          ? "ONS says its job counts are indicative, not accurate estimates."
          : "",
      ];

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
    <div className="pay-history">
      {choices}
      <div className="pay-key" aria-live="polite">
        <span>{chosen}</span>
        {careers.map((career, i) => (
          <span key={career.soc}>
            <i className={`pay-dot ${colour(i)}`} />
            {career.title} <b>{say(pointOf(i, chosen)?.[measure] ?? null)}</b>
          </span>
        ))}
      </div>
      <div
        className="pay-chart"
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
          <span key={i} className="level" style={{ top: `${y(i * step)}%` }}>
            {(isPay ? shortPounds : shortPeople)(i * step)}
          </span>
        ))}
        {[...new Set([first, Math.round((first + last) / 2), last])].map(
          (year) => (
            <span
              key={year}
              className={
                year === last
                  ? "year last"
                  : year === first
                    ? "year first"
                    : "year"
              }
              style={{ left: `${x(year)}%` }}
            >
              {year}
            </span>
          ),
        )}
        {codeChange && (
          <span className="code-change" style={{ left: `${x(2020.5)}%` }}>
            New job codes
          </span>
        )}
        {pointed !== null && (
          <span className="pointed" style={{ left: `${x(chosen)}%` }} />
        )}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {careers.map((career, i) =>
            historySegments(career.history, measure).map((segment) => (
              <path
                key={`${career.soc} ${segment[0].year}`}
                className={`${colour(i)} ${
                  isEstimate(segment[segment.length - 1]) ? "estimate" : ""
                }`}
                d={line(segment)}
              />
            )),
          )}
        </svg>
        {careers.map((career, i) => {
          // At rest the dot marks the last figure of each job, as jobs can end in different years.
          const point =
            pointed === null
              ? known[i][known[i].length - 1]
              : pointOf(i, chosen);
          return (
            point && (
              <i
                key={career.soc}
                className={`pay-dot ${colour(i)}`}
                style={{
                  left: `${x(point.year)}%`,
                  top: `${y(point[measure]!)}%`,
                }}
              />
            )
          );
        })}
      </div>
      {notPublished}
      <Source
        line={{
          origins: [
            {
              ...publishers.ons_ashe_t14,
              period: first === last ? `${last}` : `${first} to ${last}`,
              status: provisional.length ? "partly provisional" : "final",
            },
          ],
          notes: [
            ...notes,
            provisional.length
              ? `${listed(provisional)} ${provisional.length > 1 ? "are" : "is"} provisional.`
              : "",
          ].filter(Boolean),
        }}
      />
      <details>
        <summary>Read the chart as a table</summary>
        <div className="table-scroll">
          <table>
            <caption className="sr-only">{meaning}, by year</caption>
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
              {recorded.map((year) => (
                <tr key={year}>
                  <th scope="row">{year}</th>
                  {careers.map((career, i) => {
                    const point = pointOf(i, year);
                    return (
                      <td key={career.soc}>
                        {point ? say(point[measure]) : NOT_PUBLISHED}
                        {point && isEstimate(point) && ", estimate"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
