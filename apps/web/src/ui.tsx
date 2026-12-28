import type { Career, Page } from "./types";
import type { JobPair } from "./stage/job";
import { Icon, careerIcon } from "./icons";

export function CareerMark({
  career,
  large = false,
}: {
  career: Career;
  large?: boolean;
}) {
  return (
    <span
      className={`career-mark ${large ? "large" : ""} tone-${careerIcon(career.soc)}`}
    >
      <Icon name={careerIcon(career.soc)} size={large ? 30 : 23} />
    </span>
  );
}
export function External({
  href,
  children,
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a className={className} href={href} target="_blank" rel="noreferrer">
      {children}
      <Icon name="external" size={14} />
    </a>
  );
}
export function PageHeading({
  label,
  title,
  description,
  action,
}: {
  label?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        {label && <p className="page-context">{label}</p>}
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {action}
    </header>
  );
}
/** The names over the crowds, each with a piece in its colour. */
export function JobNames({ two }: { two: JobPair }) {
  return (
    <div className="job-names">
      {two.map(
        (job, side) =>
          job && (
            <p key={side}>
              <i className={`stage-piece ${side ? "blue" : "orange"}`} />
              {job.name}
            </p>
          ),
      )}
    </div>
  );
}
/** A page with nothing to show yet: what is missing and what to do about it. */
export function Notice({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <section className="notice">
      <h1>{title}</h1>
      <p className="intro">{text}</p>
      <div className="acts">{children}</div>
    </section>
  );
}
export function NeedChoices({ go }: { go: (p: Page) => void }) {
  return (
    <Notice
      title="No plan yet"
      text="Open a subject, choose a job and press “Plan this career”."
    >
      <button className="act" onClick={() => go("computer-science")}>
        Computer Science
      </button>
      <button className="act quiet" onClick={() => go("finance")}>
        Finance
      </button>
    </Notice>
  );
}
