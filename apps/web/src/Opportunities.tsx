import { useState } from "react";
import {
  allOpportunities,
  getCareerContent,
  type CareerOpportunity,
} from "./content";
import type { Career, Preferences } from "./types";
import { External } from "./ui";
import "./plan.css";

const kinds = {
  All: "All",
  Event: "Events",
  Internship: "Internships",
  Programme: "Programmes",
  Community: "Community",
};
type Kind = keyof typeof kinds;

export const isNearby = (
  { nation, location }: CareerOpportunity,
  prefs: Pick<Preferences, "nation" | "location">,
) =>
  nation === prefs.nation ||
  nation === "UK" ||
  location.toLowerCase().includes("online") ||
  location.toLowerCase().includes(prefs.location.toLowerCase());

export default function Opportunities({
  careers,
  prefs,
  update,
  notify,
}: {
  careers: Career[];
  prefs: Preferences;
  update: (change: Partial<Preferences>) => void;
  notify: (message: string) => void;
}) {
  const [kind, setKind] = useState<Kind>("All");
  const [everywhere, setEverywhere] = useState(false);
  const [onlySaved, setOnlySaved] = useState(false);
  const isSaved = ({ id }: CareerOpportunity) => prefs.saved.includes(id);
  const relevant = careers
    .flatMap(({ soc, family }) => getCareerContent(soc, family).opportunities)
    .filter(({ url }, i, all) => all.findIndex((o) => o.url === url) === i);
  const visible = (
    onlySaved
      ? allOpportunities.filter(isSaved)
      : relevant.filter((o) => everywhere || isNearby(o, prefs))
  ).filter((o) => kind === "All" || o.kind === kind);

  const toggle = (opportunity: CareerOpportunity) => {
    const { id } = opportunity;
    const was = isSaved(opportunity);
    update({
      saved: was
        ? prefs.saved.filter((other) => other !== id)
        : [...prefs.saved, id],
    });
    notify(
      was
        ? "Removed from saved opportunities."
        : "Opportunity saved in this browser.",
    );
  };

  return (
    <div className="plan-page">
      <h1 className="long">Learning and work experience</h1>
      <p className="intro">
        Links for the jobs you chose, in {prefs.nation} and online unless you
        pick all UK locations.
      </p>
      <p className="src plan-words">
        This is a curated directory, not a live list of vacancies. Dates,
        places, costs, age limits and availability change. Check with each
        organiser before you make plans.
      </p>
      <div className="plan-filters">
        <div className="choices" role="group" aria-label="Opportunity type">
          {(Object.keys(kinds) as Kind[]).map((name) => (
            <button
              key={name}
              aria-pressed={kind === name}
              onClick={() => setKind(name)}
            >
              {kinds[name]}
            </button>
          ))}
        </div>
        <select
          aria-label="Opportunity location"
          disabled={onlySaved}
          value={everywhere ? "all" : "nearby"}
          onChange={(event) => setEverywhere(event.target.value === "all")}
        >
          <option value="nearby">{prefs.nation} and online</option>
          <option value="all">All UK locations</option>
        </select>
        <label className="plan-tick">
          <input
            type="checkbox"
            checked={onlySaved}
            onChange={(event) => setOnlySaved(event.target.checked)}
          />
          Saved only ({allOpportunities.filter(isSaved).length})
        </label>
      </div>
      <p role="status">
        {visible.length} {visible.length === 1 ? "link" : "links"}
      </p>
      {visible.length ? (
        <ul className="plan-rows">
          {visible.map((opportunity) => (
            <li key={opportunity.id}>
              <div>
                <h2>{opportunity.title}</h2>
                <p className="src">
                  {opportunity.kind}, {opportunity.location}
                </p>
                <p className="plan-words">{opportunity.description}</p>
                <External className="push" href={opportunity.url}>
                  Explore with the organiser
                </External>
              </div>
              <button
                className="act quiet"
                aria-label={`Save ${opportunity.title}`}
                aria-pressed={isSaved(opportunity)}
                onClick={() => toggle(opportunity)}
              >
                {isSaved(opportunity) ? "Saved" : "Save"}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="plan-none">
          <h2>Nothing matches here</h2>
          <p>Try all UK locations, another type, or turn off “Saved only”.</p>
          <div className="acts">
            <button
              className="act"
              onClick={() => {
                setKind("All");
                setEverywhere(true);
                setOnlySaved(false);
              }}
            >
              Show all opportunities
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
