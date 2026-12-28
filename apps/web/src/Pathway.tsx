import { useEffect, useState } from "react";
import { MetricDetail } from "./CareerDetail";
import { value } from "./careerValue";
import PayHistory from "./PayHistory";
import { getCareerContent } from "./content";
import { demandTrendLabel } from "./planDocument";
import { address } from "./routes";
import Source from "./stage/Source";
import { sourceOf } from "./stage/sourceLine";
import { NOT_PUBLISHED, pounds } from "./stage/words";
import { api } from "./store";
import type { Career } from "./types";
import { External } from "./ui";
import "./plan.css";

type Plan = {
  timelines?: Record<
    string,
    { stage: string; title: string; items: string[] }[]
  >;
  related_pathway_soc?: string;
  alumni?: {
    why: string;
    questions: string[];
    template: string;
    template_apprenticeship: string;
  };
};
type RouteType = "university" | "apprenticeship";

const tabs = {
  plan: "Your route",
  skills: "Skills to build",
  study: "Universities and study",
  reality: "Pay and employment",
};
type Tab = keyof typeof tabs;

const apprenticeshipSites: Record<string, string> = {
  Scotland: "https://www.apprenticeships.scot/",
  Wales: "https://careerswales.gov.wales/apprenticeships",
  "Northern Ireland": "https://www.nidirect.gov.uk/campaigns/apprenticeships",
  England: "https://www.gov.uk/apply-apprenticeship",
};
const OfficialRoutes = ({ nation }: { nation: string }) => (
  <External href={apprenticeshipSites[nation] ?? apprenticeshipSites.England}>
    Explore official {nation} apprenticeship routes
  </External>
);

const PlainList = ({ items }: { items: string[] }) => (
  <ul>
    {items.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ul>
);

export default function Pathway({
  career,
  allowedSocs,
  nation,
  routeType,
  onRouteChange,
  onExport,
}: {
  career: Career;
  allowedSocs?: readonly string[];
  nation: string;
  routeType: RouteType;
  onRouteChange: (route: RouteType) => void;
  onExport: () => void;
}) {
  const content = getCareerContent(career.soc, career.family);
  const [tab, setTab] = useState<Tab>("plan");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setPlan(null);
    setFailed(false);
    api<Plan>(
      `path/${career.soc}?nation=${encodeURIComponent(nation)}`,
      undefined,
      controller.signal,
    )
      .then(setPlan)
      .catch((error) => {
        if (error.name !== "AbortError") setFailed(true);
      });
    return () => controller.abort();
  }, [career.soc, nation]);

  const pay = value(career, "pay_median");
  return (
    <div className="plan-page">
      <div className="plan-head">
        <div>
          <h1 className="long">{career.title}</h1>
          <p className="intro">{content.intro}</p>
          <div className="acts">
            <button className="act" onClick={onExport}>
              Save my plan
            </button>
          </div>
        </div>
        <div>
          <span className={pay === null ? "num text" : "num"}>
            {pay === null ? NOT_PUBLISHED : pounds(pay)}
          </span>
          <p className="cap">middle yearly pay in the UK</p>
          <Source
            line={sourceOf(
              [career.metrics.pay_median],
              "Middle pay for full-time employees, not starting pay.",
            )}
          />
        </div>
      </div>
      <nav className="choices plan-tabs" aria-label="Pathway sections">
        {(Object.keys(tabs) as Tab[]).map((name) => (
          <button
            key={name}
            aria-current={tab === name ? "page" : undefined}
            onClick={() => setTab(name)}
          >
            {tabs[name]}
          </button>
        ))}
      </nav>
      {tab === "plan" && (
        <RouteTab
          career={career}
          allowedSocs={allowedSocs}
          nation={nation}
          routeType={routeType}
          onRouteChange={onRouteChange}
          plan={plan}
          failed={failed}
          onStudy={() => setTab("study")}
        />
      )}
      {tab === "skills" && (
        <section>
          <h2>Skills to practise</h2>
          <p className="plan-words">
            Practise these in a project, a class or a small piece of real
            experience. One small project can build several at once. Start with
            this: <b>{content.firstSteps[0]}</b>
          </p>
          <div className="two plan-pair plan-lists">
            <div>
              <h3>Practical skills</h3>
              <p>The tools of the work.</p>
              <PlainList items={content.hardSkills} />
            </div>
            <div>
              <h3>Human skills</h3>
              <p>Useful here, and wherever you go next.</p>
              <PlainList items={content.softSkills} />
            </div>
          </div>
        </section>
      )}
      {tab === "study" && (
        <section>
          <h2>Course examples</h2>
          <p className="plan-words">
            Universities and courses to look at. They are examples, not a league
            table or a statement that you can get in.
          </p>
          {content.universities.length ? (
            <ul className="plan-rows">
              {content.universities.map(({ name, course, nation, url }) => (
                <li key={url}>
                  <div>
                    <External href={url}>{course}</External>
                    <p>
                      {name}, {nation}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="plan-block">
              <h3>Start with a practical training route</h3>
              <p>
                A university degree is not the standard first step for this
                career. Explore an apprenticeship, accredited training and your
                nation’s entry requirements.
              </p>
              <OfficialRoutes nation={nation} />
            </div>
          )}
          <div className="plan-block">
            <h3>A good university is one that fits your life</h3>
            <p>
              Compare the modules, accreditation, entry requirements, location,
              funding and support. The broadest degree isn’t always the best
              route for a regulated profession.
            </p>
            <External href="https://www.ucas.com/">Search UCAS</External>
            <External href="https://discoveruni.gov.uk/">
              Compare with Discover Uni
            </External>
          </div>
        </section>
      )}
      {tab === "reality" && (
        <section>
          <h2>Pay and employment</h2>
          <div className="plan-three">
            <MetricDetail
              career={career}
              metricKey="pay_median"
              label="Yearly pay, middle half"
            />
            <MetricDetail
              career={career}
              metricKey="demand_trend"
              label={`${demandTrendLabel(career.metrics.demand_trend)}, a year`}
            />
            <MetricDetail
              career={career}
              metricKey="exposure"
              label="AI exposure (research estimate)"
            />
          </div>
          <PayHistory careers={[career]} withMeasures />
          <p className="plan-words">
            Starting salaries, working hours and overtime are not in this data.
            Ask employers about them. Middle pay describes the full-time
            workforce, not a new starter.
          </p>
        </section>
      )}
    </div>
  );
}

function RouteTab({
  career,
  allowedSocs,
  nation,
  routeType,
  onRouteChange,
  plan,
  failed,
  onStudy,
}: {
  career: Career;
  allowedSocs?: readonly string[];
  nation: string;
  routeType: RouteType;
  onRouteChange: (route: RouteType) => void;
  plan: Plan | null;
  failed: boolean;
  onStudy: () => void;
}) {
  const content = getCareerContent(career.soc, career.family);
  const timeline = plan?.related_pathway_soc
    ? undefined
    : plan?.timelines?.[routeType];
  const stages = timeline?.length
    ? timeline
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
      ];
  return (
    <section className="plan-route">
      <div>
        <h2>Study and training routes</h2>
        <h3>{content.broadDegree}</h3>
        <p>{content.whyBroad}</p>
        <div className="choices" role="group" aria-label="Explore a route">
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
            Earn and learn
          </button>
        </div>
        {routeType === "apprenticeship" && (
          <div className="plan-note">
            <p>
              Apprenticeships combine paid work with study. Availability and
              professional eligibility vary by career and nation. Some careers
              require an approved degree or further training.
            </p>
            <OfficialRoutes nation={nation} />
          </div>
        )}
        <ol className="plan-years">
          {stages.map(({ stage, title, items }) => (
            <li key={stage}>
              <span>{stage}</span>
              <div>
                <h3>{title}</h3>
                <PlainList items={items} />
              </div>
            </li>
          ))}
        </ol>
        {failed && (
          <p role="status">
            The detailed plan is unavailable. The route above is still ready to
            explore.{" "}
            <button className="push" onClick={onStudy}>
              Explore study routes
            </button>
          </p>
        )}
        <p className="src">
          Example roadmap. Check current entry requirements, funding,
          accreditation and course details before applying.
        </p>
        {plan?.alumni && (
          <FirstConnection
            alumni={plan.alumni}
            message={
              routeType === "apprenticeship"
                ? plan.alumni.template_apprenticeship
                : plan.alumni.template
            }
          />
        )}
      </div>
      <aside>
        <div>
          <h3>Typical tasks</h3>
          <PlainList items={content.dayToDay} />
        </div>
        <RelatedCareers career={career} allowedSocs={allowedSocs} />
        <div>
          <h3>Still unsure?</h3>
          <p>
            Ask about the work or the route. The guide has prepared answers.
          </p>
          <a className="push" href={address("guides", career.soc)}>
            Open career guide
          </a>
        </div>
        <div>
          <h3>Start with an opportunity</h3>
          <p>Communities, events and experience.</p>
          <a className="push" href={address("opportunities")}>
            See opportunities
          </a>
        </div>
      </aside>
    </section>
  );
}

const FirstConnection = ({
  alumni,
  message,
}: {
  alumni: NonNullable<Plan["alumni"]>;
  message: string;
}) => (
  <details>
    <summary>Make a first connection</summary>
    <p>{alumni.why}</p>
    <h3>Questions worth asking</h3>
    <PlainList items={alumni.questions} />
    <h3>A message to get you started</h3>
    <p className="plan-message">{message}</p>
    <p>
      Personalise this with your own interests. Send it yourself when you feel
      ready.
    </p>
  </details>
);

function RelatedCareers({
  career,
  allowedSocs,
}: {
  career: Career;
  allowedSocs?: readonly string[];
}) {
  const related = (career.hedges ?? [])
    .filter(({ soc2020 }) => !allowedSocs || allowedSocs.includes(soc2020))
    .slice(0, 2);
  if (!related.length) return null;
  return (
    <div>
      <h3>Skills that open another door</h3>
      <ul className="plan-related">
        {related.map((hedge) => (
          <li key={hedge.soc2020}>
            <a href={address("jobs", hedge.soc2020)}>{hedge.title}</a>
            <p>
              {hedge.shared_skills.length
                ? `Shared skills: ${hedge.shared_skills.slice(0, 3).join(", ")}.`
                : "Skill detail is not available in these figures."}
            </p>
            <p className="src">
              Skill overlap, {hedge.status}
              {hedge.evidence === "estimate" && ", estimated job mapping"}.
            </p>
          </li>
        ))}
      </ul>
      <p className="src">
        Skill overlap is not a guarantee of lower career risk.
      </p>
    </div>
  );
}
