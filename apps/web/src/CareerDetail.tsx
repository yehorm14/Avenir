import { SalaryChart, money, percent } from "./Charts";
import { value } from "./careerValue";
import { getCareerContent } from "./content";
import { Icon } from "./icons";
import { metricLabel } from "./metricLabel";
import {
  demandTrendLabel,
  isRelativeDemand,
  metricCaveats,
} from "./planDocument";
import type { Career, Page } from "./types";
import { CareerMark } from "./ui";

export function MetricDetail({
  career,
  metricKey,
  label,
}: {
  career: Career;
  metricKey: string;
  label: string;
}) {
  const m = career.metrics[metricKey],
    v = value(career, metricKey);
  return (
    <div className="metric-detail">
      <span>{label}</span>
      <b>
        {v === null
          ? "Not available"
          : metricKey === "pay_median"
            ? m.low != null && m.high != null
              ? `${money(m.low)} – ${money(m.high)}`
              : money(v)
            : metricKey === "exposure"
              ? `${(v * 100).toFixed(0)} / 100`
              : percent(v)}
      </b>
      <small>
        {m
          ? `${metricLabel(m).text} · ${m.status} · ${m.confidence} confidence`
          : "Not included in this snapshot"}
      </small>
      {metricKey === "pay_median" && (
        <p>
          Middle half of full-time employees; excludes self-employed workers.
          This is not a starting salary.
        </p>
      )}
      {metricKey === "exposure" && (
        <p>
          Task exposure is not a probability of job loss.
          {m?.flags?.includes("multi_isco")
            ? " Multiple international occupation codes are mapped to this UK group."
            : ""}
          {m?.low != null && m.high != null
            ? ` Research range: ${Math.round(m.low * 100)}–${Math.round(m.high * 100)} / 100.`
            : ""}
          {m?.flags?.includes("sources_disagree")
            ? " Research sources disagree; treat the estimate cautiously."
            : ""}
        </p>
      )}
      {metricKey === "demand_trend" && (
        <p>
          {isRelativeDemand(m)
            ? "Annual employee-job growth relative to the typical occupation. "
            : "Historical annual employee-job growth. "}
          {m?.low != null && m.high != null
            ? `Range: ${percent(m.low)} to ${percent(m.high)}. `
            : ""}
          Not a forecast of vacancies.
        </p>
      )}
      {m?.note && <p>{m.note}</p>}
      {m && metricCaveats(m) && <p>{metricCaveats(m)}</p>}
      {m?.flags.includes("imputed_parent") && (
        <p>
          No direct figure exists; this is estimated from the wider occupation
          group.
        </p>
      )}
      {m?.flags.includes("provisional") && (
        <p>This figure is provisional and may be revised.</p>
      )}
      {m?.flags.includes("category_level") && (
        <p>
          Broad job-advert category, not this exact occupation
          {typeof m.extra?.adverts_category === "string"
            ? `: ${m.extra.adverts_category}`
            : ""}
          .
        </p>
      )}
    </div>
  );
}

/** The dialog behind "Why this could fit". It keeps keyboard focus inside until it closes. */
export default function CareerDetail({
  career,
  page,
  selected,
  onChoose,
  onExplore,
  onClose,
}: {
  career: Career;
  page: Page;
  selected: string[];
  onChoose: (career: Career) => void;
  onExplore: (career: Career) => void;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={() => onClose()}>
      <section
        className="detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="career-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          if (e.key === "Tab") {
            const all = e.currentTarget.querySelectorAll<HTMLElement>(
              'button:not([disabled]),a[href],input,summary,[tabindex="0"]',
            );
            const first = all[0],
              last = all[all.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last?.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <button
          autoFocus
          className="icon-button modal-close"
          onClick={() => onClose()}
          aria-label="Close career details"
        >
          <Icon name="close" />
        </button>
        <CareerMark career={career} large />
        <h2 id="career-title">{career.title}</h2>
        <p>{getCareerContent(career.soc, career.family).intro}</p>
        <h3>Why it is worth exploring</h3>
        <ul className="plain-list">
          {(career.reasons?.length
            ? career.reasons
            : getCareerContent(career.soc, career.family).dayToDay
          ).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <div className="evidence-metrics">
          <MetricDetail
            career={career}
            metricKey="pay_median"
            label="Annual pay, middle 50%"
          />
          <MetricDetail
            career={career}
            metricKey="demand_trend"
            label={`${demandTrendLabel(career.metrics.demand_trend)}, ${career.metrics.demand_trend?.as_of || "period unavailable"}`}
          />
          <MetricDetail
            career={career}
            metricKey="exposure"
            label="Automation exposure (research estimate)"
          />
        </div>
        <SalaryChart careers={[career]} compact />
        {page === "jobs" ? (
          <button
            className="button primary"
            onClick={() => {
              onExplore(career);
              onClose();
            }}
          >
            Explore career
          </button>
        ) : (
          <button
            className="button primary"
            disabled={!selected.includes(career.soc) && selected.length >= 3}
            onClick={() => {
              onChoose(career);
              onClose();
            }}
          >
            {selected.includes(career.soc)
              ? "Remove from my choices"
              : "Add to my choices"}
          </button>
        )}
      </section>
    </div>
  );
}
