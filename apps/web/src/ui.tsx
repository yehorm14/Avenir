import type { Career, Page } from "./types";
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
export function NeedChoices({ go }: { go: (p: Page) => void }) {
  return (
    <div className="empty-state">
      <h2>Choose a career to plan</h2>
      <p>Open a dashboard, then select “Build my plan”.</p>
      <div className="decision-buttons">
        <button
          className="button primary"
          onClick={() => go("computer-science")}
        >
          Computer Science
        </button>
        <button className="button secondary" onClick={() => go("finance")}>
          Finance
        </button>
      </div>
    </div>
  );
}
