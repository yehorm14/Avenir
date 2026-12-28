import { useState } from "react";
import { allOpportunities, getCareerContent } from "./content";
import { Icon } from "./icons";
import type { Career, Preferences } from "./types";
import { External, PageHeading } from "./ui";

export default function Opportunities({
  careers,
  prefs,
  update,
  notify,
}: {
  careers: Career[];
  prefs: Preferences;
  update: (p: Partial<Preferences>) => void;
  notify: (s: string) => void;
}) {
  const [kind, setKind] = useState("All");
  const [scope, setScope] = useState("nearby");
  const [onlySaved, setOnlySaved] = useState(false);
  const relevant = careers
    .flatMap((c) => getCareerContent(c.soc, c.family).opportunities)
    .filter((o, i, a) => a.findIndex((x) => x.url === o.url) === i);
  const all = onlySaved ? allOpportunities : relevant;
  const visible = all.filter(
    (o) =>
      (kind === "All" || o.kind === kind) &&
      (!onlySaved || prefs.saved.includes(o.id)) &&
      (onlySaved ||
        scope === "all" ||
        o.nation === prefs.nation ||
        o.nation === "UK" ||
        o.location.toLowerCase().includes("online") ||
        o.location.toLowerCase().includes(prefs.location.toLowerCase())),
  );
  return (
    <>
      <PageHeading
        label="Opportunities"
        title="Learning and work experience"
        description={`Links for your selected careers. Showing ${prefs.nation} and online options by default.`}
      />
      <div className="opportunities-toolbar">
        <div className="filter-pills" aria-label="Opportunity type">
          {["All", "Event", "Internship", "Programme", "Community"].map((k) => (
            <button
              key={k}
              className={kind === k ? "active" : ""}
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
            >
              {k === "All"
                ? "All opportunities"
                : `${k}${k === "Community" ? "" : "s"}`}
            </button>
          ))}
        </div>
        <label className="inline-select">
          <Icon name="pin" size={16} />
          <select
            aria-label="Opportunity location"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
          >
            <option value="nearby">{prefs.nation} & online</option>
            <option value="all">All UK locations</option>
          </select>
        </label>
      </div>
      <div className="directory-meta">
        <span>{visible.length} links</span>
        <label>
          <input
            type="checkbox"
            checked={onlySaved}
            onChange={(e) => setOnlySaved(e.target.checked)}
          />{" "}
          Saved only ({prefs.saved.length})
        </label>
      </div>
      <div className="opportunity-grid">
        {visible.length ? (
          visible.map((o) => (
            <article className="opportunity-card" key={o.id}>
              <div className="opportunity-card-top">
                <span
                  className={`opportunity-kind kind-${o.kind.toLowerCase()}`}
                >
                  <Icon
                    name={
                      o.kind === "Event"
                        ? "calendar"
                        : o.kind === "Community"
                          ? "chat"
                          : "book"
                    }
                    size={17}
                  />
                  {o.kind}
                </span>
                <button
                  className={`icon-button save-button ${prefs.saved.includes(o.id) ? "saved" : ""}`}
                  aria-label={`${prefs.saved.includes(o.id) ? "Unsave" : "Save"} ${o.title}`}
                  aria-pressed={prefs.saved.includes(o.id)}
                  onClick={() => {
                    update({
                      saved: prefs.saved.includes(o.id)
                        ? prefs.saved.filter((id) => id !== o.id)
                        : [...prefs.saved, o.id],
                    });
                    notify(
                      prefs.saved.includes(o.id)
                        ? "Removed from saved opportunities."
                        : "Opportunity saved to this device.",
                    );
                  }}
                >
                  <Icon name="save" size={18} />
                </button>
              </div>
              <h3>{o.title}</h3>
              <p>{o.description}</p>
              <div className="opportunity-location">
                <Icon name="pin" size={14} />
                {o.location}
              </div>
              <External href={o.url}>Explore with the organiser</External>
            </article>
          ))
        ) : (
          <div className="empty-state">
            <Icon name="calendar" size={35} />
            <h3>No matching opportunities in this view.</h3>
            <p>Try all UK locations, another type, or turn off “Saved only”.</p>
            <button
              className="button secondary"
              onClick={() => {
                setKind("All");
                setScope("all");
                setOnlySaved(false);
              }}
            >
              Show all opportunities
            </button>
          </div>
        )}
      </div>
      <div className="quiet-callout">
        <Icon name="info" size={20} />
        <p>
          This is a curated discovery directory, not a live vacancy feed. Dates,
          places, costs, age limits, and availability change. Check each
          organiser before making plans.
        </p>
      </div>
    </>
  );
}
