import { useState } from "react";
import { SalaryChart, percent } from "./Charts";
import { Icon } from "./icons";
import type { Bootstrap, Career } from "./types";
import { External, PageHeading } from "./ui";

type HistoricalGroup = {
  key: string;
  label: string;
  n: number;
  real_pay_growth: { median: number; low: number; high: number } | null;
  jobs_growth: { median: number; low: number; high: number } | null;
  share_jobs_fell: number | null;
};
function BacktestGroup({ group: g }: { group: HistoricalGroup }) {
  return (
    <article>
      <h3>{g.label}</h3>
      <div className="backtest-stat">
        <span>Occupations in the group</span>
        <b>{g.n}</b>
      </div>
      {(
        [
          ["Real pay growth", g.real_pay_growth],
          ["Employment growth", g.jobs_growth],
        ] as const
      )
        .filter(
          ([label, metric]) =>
            label === "Real pay growth" ||
            metric ||
            g.jobs_growth ||
            g.share_jobs_fell != null,
        )
        .map(([label, metric]) => (
          <div key={label} className="historical-metric">
            <div className="backtest-stat">
              <span>{label}</span>
              <b>{metric ? percent(metric.median) : "Not comparable"}</b>
            </div>
            {metric && (
              <small>
                95% confidence interval for the median: {percent(metric.low)} to{" "}
                {percent(metric.high)}
              </small>
            )}
          </div>
        ))}
      {(g.jobs_growth || g.share_jobs_fell != null) && (
        <div className="backtest-stat">
          <span>Share with fewer jobs</span>
          <b>
            {g.share_jobs_fell == null
              ? "Not comparable"
              : `${(g.share_jobs_fell * 100).toFixed(1)}%`}
          </b>
        </div>
      )}
    </article>
  );
}

export default function Evidence({
  data,
  selected,
}: {
  data: Bootstrap;
  selected: Career[];
}) {
  const windows = (data.backtest.windows ?? []) as {
    base_year: number;
    outcome_year: number;
    groups: (HistoricalGroup | null)[];
    [k: string]: unknown;
  }[];
  const [windowIndex, setWindowIndex] = useState(() => {
    let last = -1;
    windows.forEach((item, i) => {
      if (item.outcome_year <= 2020) last = i;
    });
    return last >= 0 ? last : 0;
  });
  const w = windows[windowIndex];
  const raw = data.sources as Record<string, unknown>;
  const registry = (raw?.sources ?? raw ?? {}) as Record<
    string,
    {
      name?: string;
      publisher?: string;
      url?: string;
      status?: string;
      coverage?: string;
    }
  >;
  return (
    <>
      <PageHeading
        label="Context before confidence"
        title="Where the numbers come from."
        description="Real evidence can help you ask better questions. It can't make the decision for you."
      />
      <SalaryChart careers={selected} />
      <section className="track-record">
        <div className="section-header">
          <div>
            <h2>How simple rules held up</h2>
            <p>Base-year market rules, compared with later outcomes.</p>
          </div>
          <select
            aria-label="Historical test window"
            value={windowIndex}
            onChange={(e) => setWindowIndex(Number(e.target.value))}
          >
            {windows.map((item, i) => (
              <option key={i} value={i}>
                {item.base_year} → {item.outcome_year}
              </option>
            ))}
          </select>
        </div>
        {w ? (
          <>
            <div className="backtest-groups">
              {w.groups
                ?.filter((g): g is HistoricalGroup => g !== null && g.n > 0)
                .map((g) => (
                  <BacktestGroup key={g.key} group={g} />
                ))}
            </div>
            {w.base_year < 2021 && w.outcome_year >= 2021 && (
              <p className="fine-print">
                Employment measures are not comparable across the 2021 code
                change, so this window shows pay only.
              </p>
            )}
            <p className="fine-print">
              Source: supplied historical test · Preliminary. Historical tiers
              are based on market data only; they do not test the personalised
              quiz or the pay and employment priorities you set.
            </p>
          </>
        ) : (
          <p>Historical test results aren't available in this snapshot.</p>
        )}
        <details>
          <summary>Read the method and limitations</summary>
          <p>{String(data.backtest.method ?? "")}</p>
          <ul className="plain-list">
            {((data.backtest.caveats ?? []) as string[]).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </details>
      </section>
      <section className="track-record">
        <details>
          <summary>Which historical disruption checks are useful?</summary>
          <p>
            We compare the spread between occupations during a shock with
            ordinary periods. A similar spread in ordinary years weakens the
            claim that the measure captures crisis resilience.
          </p>
          <ul className="plain-list">
            {(
              data.crises as {
                key: string;
                label: string;
                window: string;
                show_on_card?: boolean;
                placebo?: {
                  passes?: boolean | null;
                  ratio?: number;
                  note?: string;
                };
              }[]
            ).map((crisis) => (
              <li key={crisis.key}>
                <b>
                  {crisis.label} · {crisis.window}
                </b>
                :{" "}
                {crisis.show_on_card === false
                  ? "Failed the placebo threshold; excluded from recommendations."
                  : crisis.placebo?.passes === true
                    ? "Passed the placebo threshold; remains preliminary."
                    : "No placebo comparison available; treat cautiously."}
                {crisis.placebo?.ratio != null &&
                  ` Spread ratio: ${crisis.placebo.ratio.toFixed(2)}; threshold 1.25.`}
                {crisis.placebo?.note && ` ${crisis.placebo.note}`}
              </li>
            ))}
          </ul>
          <p className="fine-print">
            These checks assess market measures, not the accuracy of
            personalised career advice. Failed checks stay visible in the
            detailed evidence.
          </p>
        </details>
      </section>
      <section className="evidence-explainer">
        <h2>Know what you're looking at.</h2>
        <div>
          <article>
            <Icon name="heart" />
            <h3>Interest fit is exploratory.</h3>
            <p>
              The questions are informed by work-interest psychology. They are
              not a validated assessment. Interest matching uses the supplied
              {data.data_status.fit === "mock"
                ? " sample affinities"
                : " preliminary embedding affinities"}
              . These indices are a starting point for exploration, not
              probabilities.
            </p>
            <p>{data.data_status.fit_evaluation?.note}</p>
          </article>
          <article>
            <Icon name="chart" />
            <h3>Need isn't a promise.</h3>
            <p>
              The need signal compares historical employee-job trends across the
              available careers. It is not an LLM forecast, vacancy count, or a
              probability of finding a job.
            </p>
          </article>
          <article>
            <Icon name="money" />
            <h3>Pay needs context.</h3>
            <p>
              Median full-time pay is not a starting salary. Inflation-adjusted
              pay measures purchasing power. The data excludes self-employed
              workers; overtime and working-hours comparisons are not supplied.
            </p>
          </article>
        </div>
      </section>
      <section className="source-list">
        <h2>Follow the sources.</h2>
        {Object.entries(registry)
          .filter(([, s]) => s && typeof s === "object" && s.name && s.url)
          .map(([key, s]) => (
            <article key={key}>
              <div>
                <b>{s.publisher ?? s.name}</b>
                <p>{s.name}</p>
                <span>{s.coverage}</span>
              </div>
              <span className="subtle-badge">{s.status ?? "snapshot"}</span>
              <External href={s.url!}>View source</External>
            </article>
          ))}
      </section>
    </>
  );
}
