import { useEffect, useState, type ReactNode } from "react";
import type { Career, HistoryPoint } from "./types";
import { historySegments } from "./historySegments";
import {
  buildEmployerPulse,
  employerDataUrl,
  formatK,
  formatPay,
  parseEmployerData,
  pulseTabs,
  type EmployerData,
  type EmployerView,
  type OfficialFact,
  type PulseTab,
  type SourceLink,
} from "./employerPulseModel";
import "./employerPulse.css";

function Source({ link }: { link: SourceLink }) {
  return (
    <a href={link.href} target="_blank" rel="noreferrer">
      {link.label}
    </a>
  );
}

function Cite({ fact }: { fact: OfficialFact }) {
  return (
    <p className="src">
      <Source link={{ label: fact.cite, href: fact.source.href }} />
    </p>
  );
}

function WaysIn({ employer }: { employer: EmployerView }) {
  const { items, source } = employer.waysIn;
  return (
    <section>
      <h2>Ways in for you</h2>
      <div className="two">
        {employer.official.waysIn.map((way) => (
          <div key={way.label}>
            <h3>
              {way.href ? (
                <Source link={{ label: way.label, href: way.href }} />
              ) : (
                way.label
              )}
              {way.tag && ` ${way.tag}`}
            </h3>
            <p>{way.value}</p>
            {way.details.map((detail) => (
              <p key={detail}>{detail}</p>
            ))}
            <Cite fact={way} />
          </div>
        ))}
        <div>
          <h3>Internships and open jobs</h3>
          <ul>
            {items.map((item) => (
              <li key={item.title}>
                <Source link={{ label: item.title, href: item.href }} />
              </li>
            ))}
          </ul>
          <p className="src">
            <Source link={source} />, {employer.asOf}
          </p>
        </div>
      </div>
    </section>
  );
}

function KeyNumbers({ employer }: { employer: EmployerView }) {
  const { share } = employer;
  return (
    <section>
      <h2>{employer.name} at a glance</h2>
      <dl className="pulse-numbers">
        {employer.facts.map((fact) => (
          <div key={fact.label}>
            <dt className="cap">{fact.label}</dt>
            <dd>
              <span className="num">{fact.value}</span>
              <p className="src">
                {fact.note && `${fact.note}. `}
                <Source link={fact.source} />
                {fact.readOn && `, ${fact.readOn}`}
              </p>
            </dd>
          </div>
        ))}
        <div>
          <dt className="cap">Share price, not pay</dt>
          <dd>
            <span className="num">{share.price}</span>
            <p className="src">
              {share.ticker}, {share.change}. {share.note}{" "}
              <Source link={share.source} /> via{" "}
              <Source link={share.attribution} />, {employer.asOf}
            </p>
          </dd>
        </div>
      </dl>
    </section>
  );
}

function CareerLadder({ employer }: { employer: EmployerView }) {
  const { ladder } = employer;
  return (
    <section>
      <h2>{ladder.title}</h2>
      <ol className="pulse-ladder">
        {ladder.rows.map((row) => (
          <li key={row.level}>
            <span>
              {row.level}
              {row.reports && <small>{row.reports}</small>}
            </span>
            <span>{row.range}</span>
            <span className="pulse-track" aria-hidden="true">
              {!row.missing && (
                <i
                  style={{
                    left: `${row.lowPct}%`,
                    width: `${row.highPct - row.lowPct}%`,
                  }}
                />
              )}
            </span>
          </li>
        ))}
      </ol>
      <div className="pulse-scale" aria-hidden="true">
        {ladder.ticks.map((tick) => (
          <span key={tick.label}>{tick.label}</span>
        ))}
      </div>
      <p className="src">
        {ladder.note} <Source link={ladder.source} />, {employer.asOf}. Job
        titles: <Source link={ladder.titlesSource} />
      </p>
      <div className="pulse-story">
        <h3>{ladder.story.label}</h3>
        <p>{ladder.story.value}</p>
        <Cite fact={ladder.story} />
      </div>
    </section>
  );
}

/** Real pay over the years. The lines stretch to the page while the words keep their size. */
function PayLine({
  history,
  priceLabel,
  title,
}: {
  history: HistoryPoint[];
  priceLabel: string;
  title: string;
}) {
  const points = history.flatMap(({ year, pay_median_real: pay, flags }) =>
    typeof pay === "number" ? [{ year, pay, flags }] : [],
  );
  if (points.length < 2)
    return <p>Historical pay data isn't available for this occupation yet.</p>;
  const first = points[0];
  const last = points[points.length - 1];
  const step = 20000;
  const top =
    Math.ceil(Math.max(...points.map(({ pay }) => pay)) / step) * step;
  const x = (year: number) =>
    ((year - first.year) / (last.year - first.year)) * 100;
  const y = (pay: number) => 100 - (pay / top) * 100;
  const isEstimate = (flags: string[]) =>
    flags.some((flag) => flag.startsWith("bridged_"));
  return (
    <figure className="pulse-line">
      <div
        role="img"
        aria-label={`${title}: real median pay in ${priceLabel}, ${first.year} to ${last.year}. ${formatPay(first.pay)} in ${first.year}, ${formatPay(last.pay)} in ${last.year}.`}
      >
        {Array.from({ length: top / step + 1 }, (_, i) => i * step).map(
          (pay) => (
            <span key={pay} style={{ top: `${y(pay)}%` }}>
              {formatK(pay)}
            </span>
          ),
        )}
        <div className="pulse-plot">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            {historySegments(history, "pay_median_real").map((segment) => (
              <polyline
                key={segment[0].year}
                className={
                  isEstimate(segment[segment.length - 1].flags)
                    ? "estimate"
                    : undefined
                }
                points={segment
                  .map((p) => `${x(p.year)},${y(p.pay_median_real as number)}`)
                  .join(" ")}
              />
            ))}
          </svg>
          <i style={{ top: `${y(last.pay)}%` }} />
        </div>
      </div>
      <div className="pulse-years" aria-hidden="true">
        <span>{first.year}</span>
        <span>{last.year}</span>
      </div>
      <figcaption className="src">
        Real median pay, {first.year} to {last.year}, {priceLabel}. ONS ASHE,
        full-time employees.
        {points.some(({ flags }) => isEstimate(flags)) &&
          " Dotted years use estimated older occupation codes."}
      </figcaption>
    </figure>
  );
}

function Facts({ facts }: { facts: OfficialFact[] }) {
  return (
    <dl className="pulse-list">
      {facts.map((fact) => (
        <div key={fact.label}>
          <dt>{fact.label}</dt>
          <dd>
            {fact.label !== fact.value && <p>{fact.value}</p>}
            {fact.note && <p>{fact.note}</p>}
            <Cite fact={fact} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function PayFairness({ official }: { official: EmployerView["official"] }) {
  const gap = official.payGap;
  const cite = (label: string) => (
    <p className="src">
      <Source link={{ label, href: gap.source.href }} />
    </p>
  );
  return (
    <>
      <p>
        {gap.title}: {gap.scope}.
      </p>
      <dl className="pulse-list">
        {gap.rows.map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>
              <p>{row.value}</p>
              {cite(row.cite)}
            </dd>
          </div>
        ))}
        <div>
          <dt>Women and men in each pay quarter (UK)</dt>
          <dd>
            <ul className="pulse-quarters">
              {gap.quartiles.map(({ quarter, women, men }) => (
                <li key={quarter}>
                  <b>{quarter}</b>{" "}
                  <span>
                    {women}% women, {men}% men
                  </span>
                  <span className="pulse-track" aria-hidden="true">
                    <i style={{ width: `${women}%` }} />
                  </span>
                </li>
              ))}
            </ul>
            {cite(gap.quartilesCite)}
          </dd>
        </div>
      </dl>
      <p>{gap.reason}</p>
      <Facts facts={[official.payFairnessGlobal]} />
    </>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details>
      <summary>{title}</summary>
      {children}
    </details>
  );
}

function MoreAbout({ employer }: { employer: EmployerView }) {
  const { official } = employer;
  return (
    <section>
      <h2>More about working at {employer.name}</h2>
      <div className="pulse-more">
        <Fold title="How pay works in finance">
          <Facts facts={[...official.payWorks, official.medianPay]} />
        </Fold>
        <Fold title="Pay fairness">
          <PayFairness official={official} />
        </Fold>
        <Fold title="The company">
          <Facts facts={official.company} />
        </Fold>
        <Fold title="Benefits">
          <Facts facts={official.benefits} />
        </Fold>
      </div>
    </section>
  );
}

export default function EmployerPulse({ careers }: { careers: Career[] }) {
  const [tab, setTab] = useState<PulseTab>("finance");
  const [employerData, setEmployerData] = useState<
    EmployerData | null | undefined
  >(undefined);
  useEffect(() => {
    let live = true;
    fetch(employerDataUrl)
      .then((response) => (response.ok ? response.json() : null))
      .then((raw) => live && setEmployerData(parseEmployerData(raw)))
      .catch(() => live && setEmployerData(null));
    return () => {
      live = false;
    };
  }, []);
  const { headline, employer, employerNote, roles, note, footer, footerLinks } =
    buildEmployerPulse(careers, tab, employerData ?? null);
  return (
    <div className="pulse">
      <header>
        <h1 className="long">Careers at BlackRock, in numbers</h1>
        {employer ? (
          <p className="intro">
            Ways in, key numbers and pay, from BlackRock's own reports and
            public websites. As of {employer.asOf}.
          </p>
        ) : (
          <p className="intro" role="status">
            {employerData === null
              ? `${employerNote}.`
              : "Loading the employer figures…"}
          </p>
        )}
      </header>
      <div className="rest">
        {employer && (
          <>
            <WaysIn employer={employer} />
            <KeyNumbers employer={employer} />
            <CareerLadder employer={employer} />
          </>
        )}

        <section>
          <h2>Pay by occupation, UK</h2>
          <div
            className="pulse-switch"
            role="group"
            aria-label="Areas they hire into"
          >
            {pulseTabs.map((item) => (
              <button
                key={item.id}
                type="button"
                className="act quiet"
                aria-pressed={tab === item.id}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {headline ? (
            <>
              <div aria-live="polite">
                <h3>{headline.title}</h3>
                <span className="num">{headline.pay}</span>
                <p className="cap">
                  Median annual pay
                  {headline.fellBack && " (nearest occupation with data)"}
                </p>
                <p className="src">{headline.payLabel}</p>
                {headline.trend && (
                  <p className="pulse-trend">
                    {headline.trendLabel}: <b>{headline.trend}</b>{" "}
                    <span className="src">{headline.trendSource}</span>
                  </p>
                )}
              </div>
              <PayLine
                history={headline.history}
                priceLabel={headline.priceLabel}
                title={headline.title}
              />
            </>
          ) : (
            <p role="status">
              {note}. The pay figure and chart come from the app's evidence API
              and are not shown without it.
            </p>
          )}
        </section>

        <section>
          <h2>Roles they hire</h2>
          {roles.length ? (
            <ul className="pulse-roles">
              {roles.map((role) => (
                <li key={role.soc}>
                  <h3>
                    <a href={role.href}>{role.title}</a>
                  </h3>
                  <div>
                    <p>
                      <b>{role.pay}</b> median pay in the UK
                    </p>
                    <p className="src">{role.payLabel}</p>
                    {role.trend && (
                      <>
                        <p>
                          {role.trendLabel}: <b>{role.trend}</b>
                        </p>
                        <p className="src">{role.trendSource}</p>
                      </>
                    )}
                  </div>
                  {role.employer && (
                    <div>
                      <p>
                        <b>{role.employer.range}</b> at BlackRock (UK,
                        self-reported)
                      </p>
                      <p className="src">
                        {role.employer.title}, {role.employer.reports}.{" "}
                        <Source
                          link={{
                            label: "Glassdoor UK",
                            href: role.employer.href,
                          }}
                        />
                        , {employer?.asOf}
                      </p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>{note}</p>
          )}
        </section>

        {employer && <MoreAbout employer={employer} />}

        <section>
          <h2>Sources</h2>
          <p>{footer}</p>
          <ul className="pulse-sources">
            {footerLinks.map((link) => (
              <li key={link.label}>
                <Source link={link} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
