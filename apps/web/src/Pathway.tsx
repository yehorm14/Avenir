import { useEffect, useState } from "react";
import { SalaryChart, money } from "./Charts";
import { MetricDetail } from "./CareerDetail";
import { directPlanSocs, value } from "./careerValue";
import { getCareerContent } from "./content";
import { Icon } from "./icons";
import { api } from "./store";
import type { Career } from "./types";
import { CareerMark, External, PageHeading } from "./ui";

function RelatedCareers({
  career,
  allowedSocs,
}: {
  career: Career;
  allowedSocs?: readonly string[];
}) {
  const related =
    career.hedges
      ?.filter((hedge) => !allowedSocs || allowedSocs.includes(hedge.soc2020))
      .slice(0, 2) ?? [];
  if (!related.length) return null;
  return (
    <section className="related-careers">
      <h3>Skills that open another door.</h3>
      <p>Related careers can give you another way forward.</p>
      {related.map((h) => (
        <article key={h.soc2020}>
          {!directPlanSocs.includes(career.soc) && (
            <Icon name="path" size={18} />
          )}
          <div>
            <b>{h.title}</b>
            <p>
              {h.shared_skills.length
                ? `Shared skills: ${h.shared_skills.slice(0, 3).join(", ")}.`
                : "Skill detail is not available in this snapshot."}
            </p>
            <small>
              {h.status} skill-overlap evidence
              {h.evidence === "estimate"
                ? " · estimated occupation mapping"
                : ""}
            </small>
          </div>
        </article>
      ))}
      <small>Skill overlap is not a guarantee of lower career risk.</small>
    </section>
  );
}

type Plan = {
  timelines?: Record<
    string,
    { stage: string; title: string; items: string[] }[]
  >;
  safe_path?: { headline: string; how_to_specialise: string[] };
  related_pathway_soc?: string;
  alumni?: {
    why: string;
    find: string[];
    who: string[];
    tips: string[];
    questions: string[];
    template: string;
    template_apprenticeship: string;
  };
  degree_role?: { note: string };
  demo_note?: string;
};
export default function Pathway({
  career,
  allowedSocs,
  nation,
  routeType,
  onRouteChange,
  onExport,
  onOpportunities,
  onGuide,
}: {
  career: Career;
  allowedSocs?: readonly string[];
  nation: string;
  routeType: "university" | "apprenticeship";
  onRouteChange: (route: "university" | "apprenticeship") => void;
  onExport: () => void;
  onOpportunities: () => void;
  onGuide: () => void;
}) {
  const content = getCareerContent(career.soc, career.family);
  const focused = directPlanSocs.includes(career.soc);
  const [tab, setTab] = useState("plan");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planError, setPlanError] = useState("");
  useEffect(() => {
    const c = new AbortController();
    setPlan(null);
    setPlanError("");
    api<Plan>(
      `path/${career.soc}?nation=${encodeURIComponent(nation)}`,
      undefined,
      c.signal,
    )
      .then(setPlan)
      .catch((e) => {
        if (e.name !== "AbortError") setPlanError(e.message);
      });
    return () => c.abort();
  }, [career.soc, nation]);
  const timelines = plan?.related_pathway_soc
    ? []
    : (plan?.timelines?.[routeType] ?? []);
  return (
    <section className={`pathway${focused ? " pathway-focused" : ""}`}>
      <PageHeading
        label={focused ? "" : "Career pathway"}
        title={career.title}
        description="Compare study routes, practise the skills and choose a next step."
        action={
          <button className="button secondary" onClick={onExport}>
            <Icon name="download" size={16} /> Save my plan
          </button>
        }
      />
      <div className="path-hero">
        {!focused && <CareerMark career={career} large />}
        <div>
          {!focused && (
            <>
              <span className="tiny">Your first choice</span>
              <h2>{career.title}</h2>
            </>
          )}
          <p>{content.intro}</p>
        </div>
        <div className="path-pay">
          <b>{money(value(career, "pay_median"))}</b>
          <span>UK median annual pay</span>
          <small>ONS ASHE 2025 · Preliminary</small>
        </div>
      </div>
      <nav className="content-tabs" aria-label="Pathway sections">
        {[
          ["plan", "Your route"],
          ["skills", "Skills to build"],
          ["study", "Universities & study"],
          ["reality", "Pay and employment"],
        ].map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "active" : ""}
            aria-current={tab === id ? "page" : undefined}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === "plan" && (
        <>
          <div className="path-layout">
            <section>
              <div className="section-header">
                <h2>Study and training routes</h2>
              </div>
              <div className="broad-degree">
                {!focused && <Icon name="book" size={24} />}
                <div>
                  {!focused && (
                    <span className="tiny">A route worth exploring</span>
                  )}
                  <h3>{content.broadDegree}</h3>
                  <p>{content.whyBroad}</p>
                </div>
              </div>
              <div className="route-switch">
                <span>Explore a route</span>
                <div className="segmented">
                  <button
                    aria-pressed={routeType === "university"}
                    onClick={() => onRouteChange("university")}
                  >
                    University
                  </button>
                  <button
                    aria-pressed={routeType === "apprenticeship"}
                    onClick={() => onRouteChange("apprenticeship")}
                  >
                    Earn & learn
                  </button>
                </div>
              </div>
              {routeType === "apprenticeship" && (
                <div className="route-note">
                  <p>
                    Apprenticeships combine paid work with study. Availability
                    and professional eligibility vary by career and nation; some
                    careers require an approved degree or further training.
                  </p>
                  <External
                    href={
                      nation === "Scotland"
                        ? "https://www.apprenticeships.scot/"
                        : nation === "Wales"
                          ? "https://careerswales.gov.wales/apprenticeships"
                          : nation === "Northern Ireland"
                            ? "https://www.nidirect.gov.uk/campaigns/apprenticeships"
                            : "https://www.gov.uk/apply-apprenticeship"
                    }
                  >
                    Explore official {nation} routes
                  </External>
                </div>
              )}
              <div className="path-timeline">
                {(timelines.length
                  ? timelines
                  : [
                      {
                        stage: "This week",
                        title: "Try the work, in a small way",
                        items: content.firstSteps.slice(0, 1),
                      },
                      {
                        stage: "Next",
                        title: "Build a foundation",
                        items: [content.whyBroad],
                      },
                      {
                        stage: "As you grow",
                        title: "Find experience and specialise",
                        items: [
                          content.firstSteps[1] ??
                            "Join a community and build a small portfolio.",
                        ],
                      },
                    ]
                ).map((t, i) => (
                  <article key={t.stage}>
                    <div className="timeline-marker">{i + 1}</div>
                    <span className="tiny">{t.stage}</span>
                    <h3>{t.title}</h3>
                    <ul>
                      {t.items.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
              <RelatedCareers career={career} allowedSocs={allowedSocs} />
              {plan?.alumni && (
                <details className="alumni-kit">
                  <summary>Make a first connection</summary>
                  <p>{plan.alumni.why}</p>
                  <h3>Questions worth asking</h3>
                  <ul>
                    {plan.alumni.questions.map((q) => (
                      <li key={q}>{q}</li>
                    ))}
                  </ul>
                  <h3>A message to get you started</h3>
                  <p className="message-template">
                    {routeType === "apprenticeship"
                      ? plan.alumni.template_apprenticeship
                      : plan.alumni.template}
                  </p>
                  <p>
                    Personalise this with your own interests. Send it yourself
                    when you feel ready.
                  </p>
                </details>
              )}
              {planError && (
                <p role="status" className="fine-print">
                  The detailed plan is unavailable. The route above is still
                  ready to explore.{" "}
                  <button onClick={() => setTab("study")}>
                    Explore study routes
                  </button>
                </p>
              )}
              <p className="fine-print">
                Example roadmap. Check current entry requirements, funding,
                accreditation, and course details before applying.
              </p>
            </section>
            <aside className="path-aside">
              <section className="everyday">
                <h3>Typical tasks</h3>
                {content.dayToDay.map((s) => (
                  <p key={s}>
                    {!focused && <Icon name="check" size={16} />}
                    {s}
                  </p>
                ))}
              </section>
              <section className="guide-invite">
                {!focused && <Icon name="chat" size={28} />}
                <h3>Ask about the evidence.</h3>
                <p>
                  Ask about the work, the route, or the things you're still
                  unsure about.
                </p>
                <button
                  className="button secondary full-width"
                  onClick={onGuide}
                >
                  Open career guide {!focused && <Icon name="chat" size={16} />}
                </button>
                <small>Prepared demo guidance</small>
              </section>
              <button className="opportunity-nudge" onClick={onOpportunities}>
                {!focused && <Icon name="calendar" size={22} />}
                <b>Start with an opportunity</b>
                <span>Communities, events, and experience.</span>
                {!focused && <Icon name="arrow" size={18} />}
              </button>
            </aside>
          </div>
        </>
      )}
      {tab === "skills" && (
        <section className="skills-section">
          <h2>Skills to practise</h2>
          <p>
            Explore these through a project, a class, or a small piece of real
            experience.
          </p>
          <div className="skills-columns">
            <div>
              {!focused && <Icon name="code" size={25} />}
              <h3>Hard skills</h3>
              <p>The practical tools of the work.</p>
              {content.hardSkills.map((s, i) => (
                <div className="skill-row" key={s}>
                  {!focused && <span>{String(i + 1).padStart(2, "0")}</span>}
                  <b>{s}</b>
                  {!focused && <Icon name="plus" size={15} />}
                </div>
              ))}
            </div>
            <div>
              {!focused && <Icon name="chat" size={25} />}
              <h3>Human skills</h3>
              <p>Useful here, and wherever you go next.</p>
              {content.softSkills.map((s, i) => (
                <div className="skill-row" key={s}>
                  {!focused && <span>{String(i + 1).padStart(2, "0")}</span>}
                  <b>{s}</b>
                  {!focused && <Icon name="plus" size={15} />}
                </div>
              ))}
            </div>
          </div>
          <div className="quiet-callout">
            {!focused && <Icon name="leaf" />}
            <p>
              One small project can build several skills at once. Start with:{" "}
              <b>{content.firstSteps[0]}</b>
            </p>
          </div>
        </section>
      )}
      {tab === "study" && (
        <section className="study-section">
          <h2>Course examples</h2>
          <p>
            Established universities and course routes to explore. These are
            examples, not a league table or a statement of eligibility.
          </p>
          {content.universities.length === 0 && (
            <div className="route-note">
              <h3>Start with a practical training route.</h3>
              <p>
                A university degree is not the standard first step for this
                career. Explore an apprenticeship, accredited training, and your
                nation’s entry requirements.
              </p>
              <External
                href={
                  nation === "Scotland"
                    ? "https://www.apprenticeships.scot/"
                    : "https://www.gov.uk/apply-apprenticeship"
                }
              >
                Explore official apprenticeship routes
              </External>
            </div>
          )}
          <div className="university-list">
            {content.universities.map((u) => (
              <article key={u.name}>
                {!focused && (
                  <span className="university-icon">
                    <Icon name="building" size={25} />
                  </span>
                )}
                <div>
                  <span className="tiny">{u.nation}</span>
                  <h3>{u.name}</h3>
                  <p>{u.course}</p>
                </div>
                <External className="button secondary" href={u.url}>
                  Explore course
                </External>
              </article>
            ))}
          </div>
          <div className="study-reminder">
            <h3>A good university is one that fits your life.</h3>
            <p>
              Compare the modules, accreditation, entry requirements, location,
              funding, and support. The broadest degree isn't always the best
              route for a regulated profession.
            </p>
            <div>
              <External href="https://www.ucas.com/">Search UCAS</External>
              <External href="https://discoveruni.gov.uk/">
                Compare with Discover Uni
              </External>
            </div>
          </div>
        </section>
      )}
      {tab === "reality" && (
        <>
          <div className="evidence-metrics">
            <MetricDetail
              career={career}
              metricKey="pay_median"
              label="The middle half of annual pay"
            />
            <MetricDetail
              career={career}
              metricKey="demand_trend"
              label="Recent employment trend"
            />
            <MetricDetail
              career={career}
              metricKey="exposure"
              label="Automation exposure (research estimate)"
            />
          </div>
          <SalaryChart careers={[career]} />
          <div className="quiet-callout">
            <Icon name="info" />
            <p>
              Starting salaries, working hours, and overtime are not included in
              the supplied dataset. Ask employers about these; median earnings
              describe the full-time workforce, not a new starter.
            </p>
          </div>
        </>
      )}
    </section>
  );
}
