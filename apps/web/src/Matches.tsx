import { money, percent } from "./Charts";
import { value } from "./careerValue";
import { getCareerContent } from "./content";
import { Icon } from "./icons";
import { demandTrendLabel } from "./planDocument";
import { initial } from "./store";
import type { Career, Page, Preferences } from "./types";
import { CareerMark, PageHeading } from "./ui";

/** The ranked careers, the weights that order them, and the visitor's three choices. */
export default function Matches({
  prefs,
  matches,
  selected,
  ranking,
  error,
  onRetry,
  onInspect,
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
  onInspect: (career: Career) => void;
  choose: (career: Career) => void;
  update: (change: Partial<Preferences>) => void;
  go: (page: Page) => void;
}) {
  const topCareers = matches.slice(0, 3);
  return (
    <>
      <PageHeading title="Three careers to explore." />
      {prefs.discovery?.summary && (
        <section className="discovery-result-summary">
          <Icon name="chat" size={22} />
          <div>
            <h2>A starting point from our conversation.</h2>
            <p>{prefs.discovery.summary}</p>
            {prefs.discovery.notices?.map((n) => (
              <p className="fine-print" key={n}>
                {n.startsWith("Development split")
                  ? "Interest matching is preliminary. Treat these as starting points to explore, not a verdict about you."
                  : n}
              </p>
            ))}
          </div>
          <button className="text-button" onClick={() => go("conversation")}>
            Edit your answers
          </button>
        </section>
      )}
      <div className="results-layout">
        <section className="match-list" aria-busy={ranking}>
          {error && (
            <div className="inline-error" role="alert">
              {error}
              <button onClick={onRetry}>Try again</button>
            </div>
          )}
          {!matches.length && ranking ? (
            <div className="loading-state">
              <span className="spinner" />
              Finding your directions…
            </div>
          ) : (
            topCareers.map((c, i) => (
              <article
                key={c.soc}
                className={`match-row ${prefs.selected.includes(c.soc) ? "chosen" : ""}`}
              >
                <div className="match-row-heading">
                  <CareerMark career={c} />
                  <div className="match-title">
                    <span className="tiny">
                      {c.sector || "Career to explore"}
                    </span>
                    <button onClick={() => onInspect(c)}>
                      <h3>{c.title}</h3>
                    </button>
                  </div>
                  <span className="fit-score">
                    {Math.round(c.fit ?? 0)}
                    <small>interest index</small>
                  </span>
                </div>
                <p className="match-summary">
                  {getCareerContent(c.soc, c.family).intro}
                </p>
                <div className="match-stats">
                  <div>
                    <span>Median annual pay</span>
                    <b>{money(value(c, "pay_median"))}</b>
                  </div>
                  <div>
                    <span>{demandTrendLabel(c.metrics.demand_trend)}</span>
                    <b
                      className={
                        (value(c, "demand_trend") ?? 0) >= 0 ? "green" : ""
                      }
                    >
                      {percent(value(c, "demand_trend"))}
                      <small> / year</small>
                    </b>
                  </div>
                  <div>
                    <span>Your balance</span>
                    <div className="score-bar">
                      <i
                        style={{
                          width: `${Math.max(0, Math.min(100, c.score ?? 0))}%`,
                        }}
                      />
                    </div>
                    <b>
                      {Math.round(c.score ?? 0)}
                      <small> / 100</small>
                    </b>
                  </div>
                </div>
                <div className="match-row-footer">
                  <button className="text-button" onClick={() => onInspect(c)}>
                    Why this could fit <Icon name="chevron" size={14} />
                  </button>
                  <button
                    className={`button ${prefs.selected.includes(c.soc) ? "selected-button" : "secondary"}`}
                    aria-label={`${prefs.selected.includes(c.soc) ? "Remove" : "Choose"} ${c.title}`}
                    aria-pressed={prefs.selected.includes(c.soc)}
                    onClick={() => choose(c)}
                    disabled={
                      !prefs.selected.includes(c.soc) &&
                      prefs.selected.length >= 3
                    }
                  >
                    {prefs.selected.includes(c.soc) ? (
                      <>
                        <Icon name="check" size={16} /> Choice{" "}
                        {prefs.selected.indexOf(c.soc) + 1}
                      </>
                    ) : (
                      <>
                        Choose <Icon name="plus" size={16} />
                      </>
                    )}
                  </button>
                </div>
                {i === 0 &&
                  !prefs.discovery?.referenceSoc &&
                  !prefs.discovery?.targetSoc && (
                    <span className="sr-only">
                      Highest overall score for your current priorities.
                    </span>
                  )}
              </article>
            ))
          )}
        </section>
        <aside className="priorities-panel">
          <section className="priorities">
            <div className="section-title">
              <h3>What matters to you?</h3>
              <Icon name="compass" size={20} />
            </div>
            <p>There isn't one right balance.</p>
            {(
              [
                {
                  key: "pay",
                  label: "Pay",
                  detail: "The earning potential of the career",
                  icon: "money",
                },
                {
                  key: "interest",
                  label: "Interest",
                  detail: "How closely it fits your answers",
                  icon: "heart",
                },
                {
                  key: "need",
                  label: "Expected need",
                  detail: "A signal from recent employment trends",
                  icon: "chart",
                },
              ] as const
            ).map((w) => (
              <label className="weight-control" key={w.key}>
                <span>
                  <Icon name={w.icon} size={17} />
                  <b>{w.label}</b>
                  <output>
                    {Object.values(prefs.weights).every((v) => v === 0)
                      ? 33
                      : Math.round(
                          (prefs.weights[w.key] /
                            Object.values(prefs.weights).reduce(
                              (a, b) => a + b,
                              0,
                            )) *
                            100,
                        )}
                    %
                  </output>
                </span>
                <input
                  aria-label={`${w.label} weight`}
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={prefs.weights[w.key]}
                  onChange={(e) =>
                    update({
                      weights: {
                        ...prefs.weights,
                        [w.key]: Number(e.target.value),
                      },
                    })
                  }
                  style={
                    {
                      "--range": `${prefs.weights[w.key]}%`,
                    } as React.CSSProperties
                  }
                />
                <small>{w.detail}</small>
              </label>
            ))}
            <button
              className="text-button muted"
              onClick={() => update({ weights: initial.weights })}
            >
              <Icon name="refresh" size={14} /> Reset balance
            </button>
          </section>
          <section className="shortlist">
            <h3>Your three directions</h3>
            <p>
              The first choice becomes your main plan. Your choices stay here
              until you remove or replace them.
            </p>
            {[0, 1, 2].map((i) => (
              <div
                className={`shortlist-slot ${selected[i] ? "filled" : ""}`}
                key={i}
              >
                <span className="rank-number">{i + 1}</span>
                {selected[i] ? (
                  <>
                    <span>{selected[i].title}</span>
                    <div className="rank-controls">
                      {i > 0 && (
                        <button
                          aria-label={`Move ${selected[i].title} up`}
                          onClick={() => {
                            const next = [...prefs.selected];
                            [next[i], next[i - 1]] = [next[i - 1], next[i]];
                            update({ selected: next });
                          }}
                        >
                          <Icon name="up" size={14} />
                        </button>
                      )}
                      <button
                        aria-label={`Remove ${selected[i].title} from shortlist`}
                        onClick={() => choose(selected[i])}
                      >
                        <Icon name="close" size={14} />
                      </button>
                    </div>
                  </>
                ) : (
                  <span className="muted">
                    {
                      [
                        "Your first choice",
                        "A second possibility",
                        "Keep a third door open",
                      ][i]
                    }
                  </span>
                )}
              </div>
            ))}
            <button
              className="button primary full-width"
              disabled={selected.length !== 3 || ranking}
              onClick={() => go("path")}
            >
              Build my pathway <Icon name="arrow" size={17} />
            </button>
            <small className="shortlist-note">
              {selected.length === 3
                ? "Your choices can change. Your plan grows with you."
                : `Choose ${3 - selected.length} more ${selected.length === 2 ? "career" : "careers"} to continue.`}
            </small>
          </section>
        </aside>
      </div>
    </>
  );
}
