import { useState } from "react";
import { percent } from "./money";
import PayHistory from "./PayHistory";
import type { Bootstrap, Career } from "./types";
import { External } from "./ui";
import "./plan.css";

type HistoricalGroup = {
  key: string;
  label: string;
  n: number;
  real_pay_growth: { median: number; low: number; high: number } | null;
  jobs_growth: { median: number; low: number; high: number } | null;
  share_jobs_fell: number | null;
};
type Crisis = {
  key: string;
  label: string;
  window: string;
  show_on_card?: boolean;
  placebo?: { passes?: boolean | null; ratio?: number; note?: string };
};

const NOT_COMPARABLE = "Not comparable";

function Growth({
  label,
  growth,
}: {
  label: string;
  growth: HistoricalGroup["jobs_growth"];
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <b>{growth ? percent(growth.median) : NOT_COMPARABLE}</b>
        {growth && (
          <span className="src">
            95% confidence interval for the median: {percent(growth.low)} to{" "}
            {percent(growth.high)}
          </span>
        )}
      </dd>
    </div>
  );
}

function BacktestGroup({ group }: { group: HistoricalGroup }) {
  const { label, n, real_pay_growth, jobs_growth, share_jobs_fell } = group;
  return (
    <div>
      <h3>{label}</h3>
      <dl>
        <div>
          <dt>Jobs in the group</dt>
          <dd>
            <b>{n}</b>
          </dd>
        </div>
        <Growth label="Real pay growth" growth={real_pay_growth} />
        {(jobs_growth || share_jobs_fell != null) && (
          <>
            <Growth label="Employment growth" growth={jobs_growth} />
            <div>
              <dt>Share with fewer people</dt>
              <dd>
                <b>
                  {share_jobs_fell == null
                    ? NOT_COMPARABLE
                    : `${(share_jobs_fell * 100).toFixed(1)}%`}
                </b>
              </dd>
            </div>
          </>
        )}
      </dl>
    </div>
  );
}

function crisisResult({ show_on_card, placebo }: Crisis) {
  if (show_on_card === false)
    return "Failed the placebo threshold; excluded from recommendations.";
  return placebo?.passes === true
    ? "Passed the placebo threshold; remains preliminary."
    : "No placebo comparison available; treat cautiously.";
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
      years?: string;
    }
  >;
  return (
    <div className="plan-page">
      <h1 className="long">Where the numbers come from</h1>
      <p className="intro">
        Real evidence can help you ask better questions. It can’t make the
        decision for you.
      </p>
      <section>
        <h2>Pay and people since 2007</h2>
        <PayHistory careers={selected} withMeasures />
      </section>
      <section>
        <h2>How simple rules held up</h2>
        <p className="plan-words">
          We sorted jobs by simple market rules in one year, then looked at what
          happened five years later.
        </p>
        {w ? (
          <>
            <select
              className="plan-window"
              aria-label="Historical test window"
              value={windowIndex}
              onChange={(event) => setWindowIndex(Number(event.target.value))}
            >
              {windows.map((item, i) => (
                <option key={i} value={i}>
                  {item.base_year} to {item.outcome_year}
                </option>
              ))}
            </select>
            <div className="plan-three">
              {w.groups
                ?.filter((g): g is HistoricalGroup => g !== null && g.n > 0)
                .map((group) => (
                  <BacktestGroup key={group.key} group={group} />
                ))}
            </div>
            {w.base_year < 2021 && w.outcome_year >= 2021 && (
              <p>
                Employment is not comparable across the 2021 change of job
                codes, so this window shows pay only.
              </p>
            )}
            <p className="src">
              Source: supplied historical test on ONS figures, {w.base_year} to{" "}
              {w.outcome_year}, preliminary. The groups use market data only.
              They do not test the quiz or the pay and employment priorities you
              set.
            </p>
          </>
        ) : (
          <p>Historical test results aren’t available in this snapshot.</p>
        )}
        <details>
          <summary>Read the method and limitations</summary>
          <p>{String(data.backtest.method ?? "")}</p>
          <ul>
            {((data.backtest.caveats ?? []) as string[]).map((caveat) => (
              <li key={caveat}>{caveat}</li>
            ))}
          </ul>
        </details>
        <details>
          <summary>Which historical disruption checks are useful?</summary>
          <p>
            We compare the spread between jobs during a shock with ordinary
            years. A similar spread in ordinary years weakens the claim that the
            measure captures crisis resilience.
          </p>
          <ul>
            {(data.crises as Crisis[]).map((crisis) => (
              <li key={crisis.key}>
                <b>
                  {crisis.label}, {crisis.window.replace("-", " to ")}
                </b>
                : {crisisResult(crisis)}
                {crisis.placebo?.ratio != null &&
                  ` Spread ratio: ${crisis.placebo.ratio.toFixed(2)}; threshold 1.25.`}
                {crisis.placebo?.note && ` ${crisis.placebo.note}`}
              </li>
            ))}
          </ul>
          <p>
            These checks assess market measures, not the accuracy of
            personalised career advice. Failed checks stay visible in the
            detailed evidence.
          </p>
        </details>
      </section>
      <section>
        <h2>What the figures mean</h2>
        <div className="plan-three">
          <div>
            <h3>Interest fit is exploratory</h3>
            <p>
              The questions are informed by work-interest psychology. They are
              not a validated assessment. Matching uses the supplied{" "}
              {data.data_status.fit === "mock"
                ? "sample affinities"
                : "preliminary embedding affinities"}
              . The results are a starting point, not probabilities.
            </p>
            <p>{data.data_status.fit_evaluation?.note}</p>
          </div>
          <div>
            <h3>Growth isn’t a promise</h3>
            <p>
              The need signal compares past trends in employee jobs across the
              available careers. It is not an AI forecast, a count of vacancies
              or your chance of finding a job.
            </p>
          </div>
          <div>
            <h3>Pay needs context</h3>
            <p>
              Middle full-time pay is not a starting salary. Pay after inflation
              shows what it buys. The data leaves out self-employed workers.
              Overtime and working hours are not supplied.
            </p>
          </div>
        </div>
      </section>
      <section>
        <h2>All sources</h2>
        <ul className="plan-rows">
          {Object.entries(registry)
            .filter(([, s]) => s && typeof s === "object" && s.name && s.url)
            .map(([key, s]) => (
              <li key={key}>
                <div>
                  <External href={s.url!}>{s.name}</External>
                  <p className="src">
                    {[s.publisher, s.years, s.coverage]
                      .filter(Boolean)
                      .join(". ")}
                    . Status: {s.status ?? "snapshot"}.
                  </p>
                </div>
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
