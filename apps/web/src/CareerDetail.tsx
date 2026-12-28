import { useEffect, useRef } from "react";
import { money, percent } from "./money";
import PayHistory from "./PayHistory";
import { value } from "./careerValue";
import { getCareerContent } from "./content";
import {
  demandTrendLabel,
  isRelativeDemand,
  metricCaveats,
} from "./planDocument";
import Source from "./stage/Source";
import { sourceOf } from "./stage/sourceLine";
import type { Career, Metric } from "./types";

const figure = (key: string, metric: Metric, v: number) => {
  if (key === "exposure") return `${(v * 100).toFixed(0)} out of 100`;
  if (key !== "pay_median") return `${percent(v)} a year`;
  return metric.low != null && metric.high != null
    ? `${money(metric.low)} to ${money(metric.high)}`
    : money(v);
};

const reading = (key: string, metric: Metric) => {
  if (key === "pay_median")
    return "Middle half of full-time employees; excludes self-employed workers. This is not a starting salary.";
  if (key === "exposure")
    return "How much of the work AI tools could touch, not the chance of losing the job.";
  return `${
    isRelativeDemand(metric)
      ? "Yearly change in employee jobs, compared with the typical job."
      : "Yearly change in employee jobs."
  } History, not a forecast of vacancies.`;
};

const range = (key: string, { low, high }: Metric) => {
  if (key === "pay_median" || low == null || high == null) return "";
  return key === "exposure"
    ? `Research range: ${Math.round(low * 100)} to ${Math.round(high * 100)} out of 100.`
    : `Range: ${percent(low)} to ${percent(high)}.`;
};

export function MetricDetail({
  career,
  metricKey,
  label,
}: {
  career: Career;
  metricKey: string;
  label: string;
}) {
  const metric = career.metrics[metricKey];
  const v = value(career, metricKey);
  return (
    <div className="metric-detail">
      <span>{label}</span>
      <b>{v === null ? "Not published" : figure(metricKey, metric, v)}</b>
      {metric ? (
        <>
          <Source
            line={{
              origins: sourceOf([metric], "").origins,
              notes: [reading(metricKey, metric), range(metricKey, metric)],
            }}
          />
          <p className="src">
            Confidence: {metric.confidence}. {metric.note}{" "}
            {metricCaveats(metric)}
          </p>
        </>
      ) : (
        <p className="src">Not included in these figures.</p>
      )}
    </div>
  );
}

/** The dialog behind "Why this could fit". The browser keeps the focus inside and gives it back on closing. */
export default function CareerDetail({
  career,
  selected,
  onChoose,
  onClose,
}: {
  career: Career;
  selected: string[];
  onChoose: (career: Career) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const close = () => dialog.current?.close();
  const content = getCareerContent(career.soc, career.family);
  return (
    <dialog
      ref={dialog}
      className="why"
      aria-labelledby="career-title"
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && close()}
    >
      <div>
        <button className="push" onClick={close}>
          Close
        </button>
        <h2 id="career-title">{career.title}</h2>
        <p className="intro">{content.intro}</p>
        <h3>Why it is worth exploring</h3>
        <ul>
          {(career.reasons?.length ? career.reasons : content.dayToDay).map(
            (reason) => (
              <li key={reason}>{reason}</li>
            ),
          )}
        </ul>
        <div className="why-figures">
          <MetricDetail
            career={career}
            metricKey="pay_median"
            label="Yearly pay, middle half"
          />
          <MetricDetail
            career={career}
            metricKey="demand_trend"
            label={demandTrendLabel(career.metrics.demand_trend)}
          />
          <MetricDetail
            career={career}
            metricKey="exposure"
            label="AI exposure (research estimate)"
          />
        </div>
        <PayHistory careers={[career]} withMeasures />
        <div className="acts">
          <button
            className="act"
            onClick={() => {
              onChoose(career);
              close();
            }}
          >
            {selected.includes(career.soc)
              ? "Remove from my choices"
              : "Add to my choices"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
