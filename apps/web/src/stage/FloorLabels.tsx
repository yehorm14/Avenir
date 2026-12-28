import { Fragment, type CSSProperties } from "react";
import type { Rect } from "./arrangements";
import type { Placed } from "./crowd";
import type { StageJob } from "./job";
import { NOT_PUBLISHED, pounds, shortPounds, signedPercent } from "./words";

/** Labels are ordinary HTML, set beside the pieces from the same numbers that place them. */

type LabelsOf<T> = Extract<Placed["arrangement"]["labels"], { topic: T }>;

const PAY_STEPS = [5000, 10000, 20000, 25000, 50000];

const at = (left: number, top: number, more?: CSSProperties) => ({
  left: Math.round(left),
  top: Math.round(top),
  ...more,
});

function PayLabels({
  labels,
  clear,
}: {
  labels: LabelsOf<"pay">;
  clear: Rect;
}) {
  const { lanes, axisY, payAtEdges, xOfPay } = labels;
  return (
    <>
      {lanes.map(({ job, side, middleX, range, pieces, frontY, depth }) => {
        const y = frontY - clear.y;
        if (middleX === null)
          return (
            <span key={side} style={at(0, y - 28)}>
              {job.name}: pay not published
            </span>
          );
        const x = middleX - clear.x;
        const tall = range !== null || !pieces;
        return (
          <Fragment key={side}>
            {range && (
              <>
                <i
                  className={side ? "bar blue" : "bar orange"}
                  style={at(range.lowX - clear.x, y + 5, {
                    width: Math.round(range.highX - range.lowX),
                  })}
                />
                <span
                  className="ends-here"
                  style={at(range.lowX - clear.x - 10, y - depth / 2)}
                >
                  {pounds(job.low)}
                </span>
                <span
                  className="starts-here"
                  style={at(range.highX - clear.x + 10, y - depth / 2)}
                >
                  {pounds(job.high)}
                </span>
              </>
            )}
            <i
              className="middle"
              style={at(x - 1.5, tall ? y - depth : y + 2, {
                height: Math.round(tall ? depth + 9 : 7),
              })}
            />
            <b className="under" style={at(x, y + 11)}>
              {pounds(job.pay)}
            </b>
          </Fragment>
        );
      })}
      {lanes.some((lane) => lane.middleX !== null) && (
        <div className="axis" style={{ top: Math.round(axisY - clear.y + 4) }}>
          {payMarks(payAtEdges, clear.width).map((amount) => (
            <span
              key={amount}
              style={{ left: Math.round(xOfPay(amount) - clear.x) }}
            >
              {shortPounds(amount)}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

/** Round pay figures along the axis, far enough apart to read and clear of both ends. */
export function payMarks([from, to]: [number, number], width: number) {
  const payPerPixel = (to - from) / width;
  const room = width < 600 ? 62 : 90;
  const step = PAY_STEPS.find((pay) => pay / payPerPixel > room) ?? 100000;
  const margin = 22 * payPerPixel;
  const marks: number[] = [];
  for (let pay = Math.ceil(from / step) * step; pay < to - margin; pay += step)
    if (pay > from + margin) marks.push(pay);
  return marks;
}

function GrowthLabels({
  labels: { marks, lineY },
  jobs,
  clear,
}: {
  labels: LabelsOf<"growth">;
  jobs: Placed["jobs"];
  clear: Rect;
}) {
  const line = lineY - clear.y;
  return (
    <>
      {marks.map(({ side, middleX, width, frontY }) => {
        const trend = jobs[side]?.trend ?? null;
        const x = middleX - clear.x;
        const y = frontY - clear.y;
        if (trend === null)
          return (
            <span key={side} className="under" style={at(x, line + 10)}>
              {NOT_PUBLISHED}
            </span>
          );
        return (
          <Fragment key={side}>
            <i
              className={side ? "bar blue" : "bar orange"}
              style={at(x - width / 2, y + 5, { width: Math.round(width) })}
            />
            <b className="under large" style={at(x, y + 12)}>
              {signedPercent(trend)}
            </b>
          </Fragment>
        );
      })}
      <span
        className={jobs.includes(null) ? "typical alone" : "typical"}
        style={{ top: Math.round(line) }}
      >
        Typical
        <br />
        job
      </span>
    </>
  );
}

function ScoreLabels({
  labels: { marks, frontY, fullHeight },
  clear,
}: {
  labels: LabelsOf<"ai">;
  clear: Rect;
}) {
  const [first] = marks;
  if (!first) return null;
  const left =
    marks.length > 1
      ? clear.width / 2
      : first.middleX - first.width / 2 - 16 - clear.x;
  return (
    <>
      <div
        className="scale"
        style={at(left, frontY - fullHeight - clear.y, {
          height: Math.round(fullHeight),
        })}
      >
        <span>100</span>
        <span>0</span>
      </div>
      {marks.map(
        ({ side, middleX, score }) =>
          score === null && (
            <span
              key={side}
              className="under"
              style={at(middleX - clear.x, frontY - clear.y - 28)}
            >
              {NOT_PUBLISHED}
            </span>
          ),
      )}
    </>
  );
}

function MissingCrowds({ jobs }: { jobs: Placed["jobs"] }) {
  const pair = !jobs.includes(null);
  const isMissing = (job: StageJob | null) => job !== null && job.jobs === null;
  return jobs.map(
    (job, side) =>
      isMissing(job) && (
        <span
          key={side}
          className={pair ? "under no-crowd beside-other" : "under no-crowd"}
          style={{ left: pair ? (side ? "75%" : "25%") : "50%", top: "45%" }}
        >
          Crowd size not published
        </span>
      ),
  );
}

export default function FloorLabels({ placed }: { placed: Placed }) {
  const { arrangement, view, jobs } = placed;
  const { labels } = arrangement;
  const { clear } = view;
  switch (labels.topic) {
    case "pay":
      return <PayLabels labels={labels} clear={clear} />;
    case "growth":
      return <GrowthLabels labels={labels} jobs={jobs} clear={clear} />;
    case "ai":
      return <ScoreLabels labels={labels} clear={clear} />;
    default:
      return <MissingCrowds jobs={jobs} />;
  }
}
