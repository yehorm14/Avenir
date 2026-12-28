import { Fragment, useEffect, useState } from "react";
import {
  BACKTEST_RULE_LINE,
  EXCLUDED_CRISIS_LABEL,
  FIT_TAGS_LINE,
  HEDGE_INTRO,
  normaliseEvidencePack,
  type EvidencePackView,
} from "./evidencePack";
import { address } from "./routes";
import { api } from "./store";

function PackSource({ sources }: { sources: EvidencePackView["sources"] }) {
  return (
    <p className="src">
      Source:{" "}
      {sources.length
        ? sources.map(({ key, name, url, asOf, licence }, i) => (
            <Fragment key={key}>
              {i > 0 && "; "}
              {url ? (
                <a href={url} target="_blank" rel="noreferrer">
                  {name}
                </a>
              ) : (
                name
              )}
              {asOf && `, ${asOf}`}
              {licence && `, ${licence}`}
            </Fragment>
          ))
        : "not supplied"}
      .
    </p>
  );
}

/** The offline analysis of one job. Without its evidence pack nothing shows. */
export default function JobStatistics({ soc }: { soc: string }) {
  const [pack, setPack] = useState<EvidencePackView | "loading" | null>(
    "loading",
  );
  useEffect(() => {
    const controller = new AbortController();
    setPack("loading");
    api(`careers/${soc}/evidence-pack`, undefined, controller.signal)
      .then(normaliseEvidencePack)
      .catch(() => null)
      .then((result) => {
        if (!controller.signal.aborted) setPack(result);
      });
    return () => controller.abort();
  }, [soc]);

  if (pack === "loading") return <p role="status">Loading the statistics…</p>;
  if (!pack) return null;
  return (
    <>
      <details>
        <summary>Statistics for this role</summary>
        <dl className="job-measures">
          {pack.metricLines.map(({ label, display, provenance }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {display}
                <p className="src">{provenance}</p>
              </dd>
            </div>
          ))}
        </dl>
        {pack.historyNote && <p className="src">{pack.historyNote}</p>}
        <PackSource sources={pack.sources} />
      </details>
      <details>
        <summary>Hedge careers</summary>
        <p>{HEDGE_INTRO}.</p>
        {pack.hedges.length ? (
          <ul>
            {pack.hedges.map((hedge) => (
              <li key={hedge.soc}>
                <a href={address("jobs", hedge.soc)}>{hedge.title}</a>,{" "}
                {hedge.pay ?? "pay not supplied"},{" "}
                {hedge.trend ?? "trend not supplied"}
                {hedge.evidence && <p className="src">{hedge.evidence}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p>No hedge career is supplied for this job.</p>
        )}
      </details>
      <details>
        <summary>Historical rule checks</summary>
        <p>
          {pack.backtest.summary ??
            pack.backtest.note ??
            "No summary is supplied for this job."}
        </p>
        {pack.backtest.summary && pack.backtest.note && (
          <p className="src">{pack.backtest.note}</p>
        )}
        <p className="src">{BACKTEST_RULE_LINE}</p>
      </details>
      <details>
        <summary>Crisis checks</summary>
        {pack.crises.length ? (
          <dl className="job-measures">
            {pack.crises.map(({ name, period, result, excluded }) => (
              <div key={`${name} ${period}`}>
                <dt>
                  {name}, {period}
                </dt>
                <dd>
                  {result}
                  {excluded && <p className="src">{EXCLUDED_CRISIS_LABEL}</p>}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>No crisis checks are supplied for this job.</p>
        )}
        <p className="src">
          Checks that failed the placebo test are shown but never used to
          recommend a job.
        </p>
      </details>
      {pack.fitTags && (
        <details>
          <summary>Interest fit</summary>
          <p>
            {pack.fitTags.join(", ") ||
              "No interest tags are supplied for this job"}
            .
          </p>
          <p className="src">Interest tags {FIT_TAGS_LINE}, preliminary.</p>
        </details>
      )}
      {pack.caveats.length > 0 && (
        <details>
          <summary>What to be careful about</summary>
          <ul>
            {pack.caveats.map((caveat) => (
              <li key={caveat}>{caveat}</li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
