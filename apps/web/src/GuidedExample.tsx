import { exampleSteps } from "./exampleProfile";
import type { Page } from "./types";
import "./plan.css";

/** Says that this is Amira's plan and leads back to the visitor's own plan, or to a clean one. */
export default function GuidedExample({
  page,
  go,
  onLeave,
  restoresPlan,
}: {
  page: Page;
  go: (page: Page) => void;
  onLeave: () => void;
  /** True when leaving brings back the visitor's own plan. */
  restoresPlan: boolean;
}) {
  return (
    <aside className="guided-example" aria-label="Example profile">
      <div>
        <strong>Example profile: Amira</strong>
        <p>
          Prepared sample answers, not yours. No personal details or provider
          keys are used. The plan stays in this browser and is never sent to an
          account.
        </p>
        <ol className="choices">
          {exampleSteps.map((step, i) => (
            <li key={step.page}>
              {i + 1}.{" "}
              <button
                type="button"
                onClick={() => go(step.page)}
                aria-current={page === step.page ? "step" : undefined}
              >
                {step.label}
              </button>
            </li>
          ))}
        </ol>
      </div>
      <button className="act quiet" type="button" onClick={onLeave}>
        {restoresPlan ? "Back to my own plan" : "Start a fresh session"}
      </button>
    </aside>
  );
}
