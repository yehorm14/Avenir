import { useEffect, useState } from "react";
import { address } from "./routes";

type Confidence = "high" | "medium" | "low";
type ComponentScore = { score: number | null; confidence: Confidence };
type ComponentKey =
  "fit" | "expected_return" | "risk" | "market_risk" | "disruption_risk";
type Components = Record<ComponentKey, ComponentScore>;
type EvidenceCareer = {
  soc2020: string;
  title: string;
};
type Pick = {
  tier: "ambitious" | "safe" | "balanced";
  career: EvidenceCareer;
  components: Components;
  vs_first_idea: Record<string, number | null>;
};
type Recommendation = {
  first_idea: EvidenceCareer | null;
  first_idea_components: Components | null;
  picks: Pick[];
};
type Envelope = {
  ok: boolean;
  data: Recommendation | null;
  error?: { message?: string } | null;
};
type Result = {
  key: string;
  status: "loading" | "error" | "ready";
  envelope?: Envelope;
  message?: string;
};
type Props = {
  tags: string[];
  firstIdea: string;
  nation: string;
};

const tiers = {
  ambitious: "High earnings",
  safe: "Lower risk",
  balanced: "Balanced",
};
const measures: { key: ComponentKey; label: string; direction: string }[] = [
  { key: "fit", label: "Interest fit", direction: "Higher fits you better" },
  {
    key: "expected_return",
    label: "Earnings",
    direction: "Higher means better pay evidence",
  },
  { key: "risk", label: "Risk overall", direction: "Lower is safer" },
  { key: "market_risk", label: "Market risk", direction: "Lower is safer" },
  {
    key: "disruption_risk",
    label: "AI exposure",
    direction: "Lower means fewer tasks AI could touch",
  },
];
const number = (value: number) =>
  value.toLocaleString("en-GB", { maximumFractionDigits: 1 });

function Score({
  component,
  delta,
}: {
  component?: ComponentScore | null;
  /** Points against the first idea. Left out for the first idea itself. */
  delta?: number | null;
}) {
  return (
    <>
      <b>
        {component?.score == null ? "Not available" : number(component.score)}
      </b>
      {component && (
        <span className="src">{component.confidence} confidence</span>
      )}
      {delta !== undefined && (
        <span className="src">
          {delta === null
            ? "No comparison"
            : delta === 0
              ? "Same as your first idea"
              : `${number(Math.abs(delta))} ${delta > 0 ? "higher" : "lower"}`}
        </span>
      )}
    </>
  );
}

/** Up to three other careers set against a first idea, from the canonical decision API. */
export default function DecisionReview({ tags, firstIdea, nation }: Props) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const reference = firstIdea.trim();
  const body = JSON.stringify({
    profile: {
      interests: tags,
      nation: nation
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, "_"),
      automation_worry: 0.5,
    },
    first_idea: reference,
  });
  const requestKey = `${attempt}:${body}`;

  useEffect(() => {
    if (!reference) return;
    const controller = new AbortController();
    setResult({ key: requestKey, status: "loading" });
    async function load() {
      let serverMessage: string | undefined;
      try {
        const response = await fetch("/api/v1/recommendations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          signal: controller.signal,
        });
        const envelope: Envelope = await response.json();
        if (!response.ok || !envelope.ok || !envelope.data) {
          serverMessage = envelope.error?.message;
          throw new Error("Comparison unavailable");
        }
        if (!controller.signal.aborted)
          setResult({ key: requestKey, status: "ready", envelope });
      } catch {
        if (controller.signal.aborted) return;
        setResult({
          key: requestKey,
          status: "error",
          message:
            serverMessage ||
            "The comparison could not load. Check your connection and retry.",
        });
      }
    }
    void load();
    return () => controller.abort();
  }, [body, reference, requestKey]);

  // A changed profile hides the previous response immediately, before the effect runs.
  const current = result?.key === requestKey ? result : null;
  const data = current?.envelope?.data;

  const rows = measures.filter(({ key }) => key !== "fit" || tags.length > 0);

  return (
    <div className="subject-trade-offs">
      <h3>What you would trade for something else</h3>
      {current?.status === "error" ? (
        <div role="alert">
          <p>{current.message}</p>
          <button
            className="push"
            onClick={() => setAttempt((count) => count + 1)}
          >
            Try again
          </button>
        </div>
      ) : !data ? (
        <p role="status">Comparing the evidence…</p>
      ) : !data.picks.length ? (
        <p>
          No other career meets the evidence requirements. Try another first
          idea.
        </p>
      ) : (
        <>
          <p>
            Other careers among the 20 that Avenir can plan, set against the
            first job above. Each number is an index out of 100, not a
            probability.
          </p>
          <div
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Trade-offs; scroll sideways if needed"
          >
            <table>
              <thead>
                <tr>
                  <th scope="col">Index</th>
                  {data.first_idea && (
                    <th scope="col">
                      <span className="src">First idea</span>
                      <a href={address("jobs", data.first_idea.soc2020)}>
                        {data.first_idea.title}
                      </a>
                    </th>
                  )}
                  {data.picks.map(({ career, tier }) => (
                    <th scope="col" key={career.soc2020}>
                      <span className="src">{tiers[tier]}</span>
                      <a href={address("jobs", career.soc2020)}>
                        {career.title}
                      </a>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ key, label, direction }) => (
                  <tr key={key}>
                    <th scope="row">
                      {label}
                      <span className="src">{direction}</span>
                    </th>
                    {data.first_idea && (
                      <td>
                        <Score component={data.first_idea_components?.[key]} />
                      </td>
                    )}
                    {data.picks.map((pick) => (
                      <td key={pick.career.soc2020}>
                        <Score
                          component={pick.components[key]}
                          delta={
                            data.first_idea
                              ? (pick.vs_first_idea[key] ?? null)
                              : undefined
                          }
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="src">
            Avenir’s own indexes from ONS pay and job figures, 2025,
            provisional, and ILO AI exposure, 2025, estimate.
            {!tags.length &&
              " Your interests are left out until you take the quiz."}
            {data.picks.length < 3 &&
              " Fewer than three careers meet the evidence requirements."}
          </p>
        </>
      )}
    </div>
  );
}
