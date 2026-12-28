import type { JobPair } from "./stage/job";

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
    </a>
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
