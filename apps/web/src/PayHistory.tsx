import { useLayoutEffect, useRef, useState } from "react";
import { historySegments } from "./historySegments";
import { evidencePriceLabel } from "./planDocument";
import Source from "./stage/Source";
import { publishers } from "./stage/sourceLine";
import { pounds, shortPounds } from "./stage/words";
import type { Career, HistoryPoint } from "./types";
import "./payHistory.css";

type Paid = HistoryPoint & { pay_median_real: number };
const paidYears = (career: Career) =>
  career.history.filter(
    (point): point is Paid => point.pay_median_real !== null,
  );
const isEstimate = (point: HistoryPoint) =>
  point.flags.some((flag) => flag.startsWith("bridged_"));
const colours = ["orange", "blue"] as const;

/** Middle pay after inflation, one line for each job: the first orange, the second blue. */
export default function PayHistory({ careers }: { careers: Career[] }) {
  const paid = careers.map(paidYears);
  const all = paid.flat();
  const missing = careers.filter((_, i) => !paid[i].length);
  const notPublished = missing.length > 0 && (
    <p>
      No pay history is published for{" "}
      {missing.map((career) => career.title).join(" or ")}.
    </p>
  );
  if (!all.length) return notPublished;

  const years = all.map((point) => point.year);
  const [first, last] = [Math.min(...years), Math.max(...years)];
  const has = (flag: string) => all.some((point) => point.flags.includes(flag));
  const prices = evidencePriceLabel(careers[0]);
  return (
    <div className="pay-history">
      <p className="pay-key">
        {careers.map((career, i) => (
          <span key={career.soc}>
            <i className={`stage-piece ${colours[i]}`} />
            {career.title}
          </span>
        ))}
      </p>
      <Chart careers={careers} first={first} last={last} />
      {notPublished}
      <Source
        line={{
          origins: [
            {
              name: publishers.ons_ashe_t14.name,
              url: publishers.ons_ashe_t14.url,
              period: `${first} to ${last}`,
              status: has("provisional") ? "partly provisional" : "final",
            },
          ],
          notes: [
            `Middle pay in ${prices} (${careers[0].evidence_metadata?.price_base ?? "ONS CPIH"}).`,
            "Full-time employees, not self-employed people.",
            has("bridged_soc2010") || has("bridged_soc2000")
              ? "Dotted years are estimates from older job codes."
              : "",
            has("bridged_low_purity")
              ? "Some older codes mixed several jobs, so those years may not describe the job well."
              : "",
            has("covid_year") ? "COVID distorted 2020." : "",
            has("provisional") ? "2025 is provisional." : "",
          ].filter(Boolean),
        }}
      />
      <details>
        <summary>Read the chart as a table</summary>
        <table>
          <caption className="sr-only">
            Middle yearly pay in {prices}, by year
          </caption>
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
            {Array.from({ length: last - first + 1 }, (_, i) => first + i).map(
              (year) => (
                <tr key={year}>
                  <th scope="row">{year}</th>
                  {paid.map((points, i) => {
                    const point = points.find((p) => p.year === year);
                    return (
                      <td key={careers[i].soc}>
                        {pounds(point?.pay_median_real ?? null)}
                        {point && isEstimate(point) && ", estimate"}
                      </td>
                    );
                  })}
                </tr>
              ),
            )}
          </tbody>
        </table>
      </details>
    </div>
  );
}

const LEFT = 44;
const RIGHT = 16;
const TOP = 26;
const BOTTOM = 30;

/** Drawn at its real size, so the words never shrink. */
function Chart({
  careers,
  first,
  last,
}: {
  careers: Career[];
  first: number;
  last: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const measure = () =>
      setSize({
        width: box.current!.clientWidth,
        height: box.current!.clientHeight,
      });
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(box.current!);
    return () => sizes.disconnect();
  }, []);

  const paid = careers.map(paidYears);
  const most = Math.max(...paid.flat().map((point) => point.pay_median_real));
  const step = most > 100000 ? 50000 : most > 60000 ? 20000 : 10000;
  const top = Math.ceil(most / step) * step;
  const x = (year: number) =>
    LEFT +
    ((year - first) / Math.max(last - first, 1)) * (width - LEFT - RIGHT);
  const y = (pay: number) =>
    height - BOTTOM - (pay / top) * (height - TOP - BOTTOM);
  const path = (points: HistoryPoint[]) => {
    const spots = points.map(
      (point) => `${x(point.year)} ${y(point.pay_median_real!)}`,
    );
    // A year on its own still needs a line to itself, or it would not show.
    return `M${spots[0]}L${spots.join("L")}`;
  };
  const middle = Math.round((first + last) / 2);
  const said = careers.flatMap(({ title }, i) => {
    const [from, to] = [paid[i][0], paid[i][paid[i].length - 1]];
    return from && to
      ? `${title}: ${pounds(from.pay_median_real)} in ${from.year}, ${pounds(to.pay_median_real)} in ${to.year}.`
      : [];
  });

  return (
    <div ref={box} className="pay-chart">
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={said.join(" ")}
        >
          {Array.from({ length: top / step + 1 }, (_, i) => i * step).map(
            (pay) => (
              <g key={pay}>
                <path
                  className="grid"
                  d={`M${LEFT} ${y(pay)}H${width - RIGHT}`}
                />
                <text x="0" y={y(pay) + 5}>
                  {shortPounds(pay)}
                </text>
              </g>
            ),
          )}
          {[...new Set([first, middle, last])].map((year) => (
            <text
              key={year}
              x={x(year)}
              y={height - 6}
              textAnchor={
                year === first ? "start" : year === last ? "end" : "middle"
              }
            >
              {year}
            </text>
          ))}
          {careers.map((career, i) => {
            const end = paid[i][paid[i].length - 1];
            return (
              <g key={career.soc} className={colours[i]}>
                {historySegments(career.history, "pay_median_real").map(
                  (points) => (
                    <path
                      key={points[0].year}
                      className={
                        isEstimate(points[points.length - 1])
                          ? "line estimate"
                          : "line"
                      }
                      d={path(points)}
                    />
                  ),
                )}
                {end && (
                  <circle cx={x(end.year)} cy={y(end.pay_median_real)} r="6" />
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
