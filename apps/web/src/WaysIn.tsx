import { address } from "./routes";
import type { Preferences } from "./types";

const cities: Record<string, string[]> = {
  Scotland: ["Glasgow", "Edinburgh", "Aberdeen", "Dundee", "Inverness"],
  England: [
    "London",
    "Manchester",
    "Birmingham",
    "Leeds",
    "Liverpool",
    "Bristol",
    "Newcastle",
    "Sheffield",
  ],
  Wales: ["Cardiff", "Swansea", "Newport"],
  "Northern Ireland": ["Belfast", "Derry"],
};

const limits = [
  "It does not predict your future, your pay, or whether you will get a job.",
  "Scores are not a chance of success.",
  "The quiz is not a psychological test.",
  "Courses and routes are examples. Check eligibility with each provider.",
  "No account or tracking: your plan stays in this browser.",
];

/** The end of the home page: the other ways to start, and where the visitor lives. */
export default function WaysIn({
  savedPlan,
  isExample,
  onConversation,
  onAmira,
  amiraBusy,
  amiraError,
  nation,
  location,
  onPlace,
}: {
  /** The first job of a saved plan. */
  savedPlan?: string;
  /** The saved plan is Amira's, not the visitor's. */
  isExample: boolean;
  onConversation: (mode: "known" | "explore") => void;
  onAmira: () => void;
  amiraBusy: boolean;
  amiraError: string;
  nation: string;
  location: string;
  onPlace: (place: Partial<Pick<Preferences, "nation" | "location">>) => void;
}) {
  const nearby = cities[nation] ?? [];
  return (
    <>
      {savedPlan && (
        <section className="ways-row">
          <h2>
            {isExample ? "Amira’s example plan" : "Your plan"}: {savedPlan}
          </h2>
          <a className="act" href={address("overview")}>
            {isExample ? "Continue the example" : "Continue my plan"}
          </a>
        </section>
      )}
      <section className="ways-row">
        <h2>Not sure which two to compare?</h2>
        <a className="act" href={address("quiz")}>
          Take the quiz
        </a>
      </section>
      <section className="two ways-more">
        <div>
          <h3>Talk it through</h3>
          <p>
            Answer a few questions in your own words. Start from a job you know,
            or let Avenir find some.
          </p>
          <div className="acts">
            <button
              className="act quiet"
              onClick={() => onConversation("known")}
            >
              I have a job in mind
            </button>
            <button
              className="act quiet"
              onClick={() => onConversation("explore")}
            >
              Find careers
            </button>
          </div>
        </div>
        <article aria-labelledby="amira">
          <h3 id="amira">Amira, 17, S6 in Glasgow</h3>
          <p>
            An example. Amira likes maths and art and is considering
            architecture. See the jobs that match the prepared answers, and the
            plan. This replaces your current career choices in this browser
            until you leave the example.
          </p>
          <div className="acts">
            <button
              className="act quiet"
              onClick={onAmira}
              disabled={amiraBusy}
            >
              {amiraBusy ? "Comparing…" : "Use Amira’s example profile"}
            </button>
          </div>
          {amiraError && <p role="alert">{amiraError}</p>}
        </article>
        <div>
          <h3>One subject at a time</h3>
          <p>
            Weigh the jobs of a subject by what matters to you: pay or recent
            growth.
          </p>
          <div className="acts">
            <a
              className="act quiet"
              href={address("computer-science", "compare")}
            >
              Computer Science
            </a>
            <a className="act quiet" href={address("finance", "compare")}>
              Finance
            </a>
          </div>
        </div>
        <div>
          <h3>One employer up close</h3>
          <p>
            Careers at BlackRock in numbers: the share price, the jobs and how
            to ask for an introduction.
          </p>
          <div className="acts">
            <a className="act quiet" href={address("blackrock")}>
              See BlackRock
            </a>
          </div>
        </div>
      </section>
      <section className="two ways-more">
        <div role="group" aria-labelledby="where">
          <h3 id="where">Where do you live?</h3>
          <p>Your plan shows routes and opportunities near you.</p>
          <div className="ways-place">
            <label>
              Nation
              <select
                value={nation}
                onChange={(event) =>
                  onPlace({
                    nation: event.target.value,
                    location: cities[event.target.value][0],
                  })
                }
              >
                {Object.keys(cities).map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              City
              <select
                value={location}
                onChange={(event) => onPlace({ location: event.target.value })}
              >
                {[...new Set([...nearby, location])].map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div>
          <h3>What Avenir is not</h3>
          <ul>
            {limits.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
