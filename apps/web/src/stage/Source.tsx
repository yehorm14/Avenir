import { Fragment } from "react";
import type { SourceLine } from "./sourceLine";

/** The source of a figure as one line of text, with links to the publishers. */
export default function Source({ line }: { line: SourceLine }) {
  const { origins, status, notes } = line;
  return (
    <p className="stage-source">
      {origins.map(({ name, url, period }, i) => (
        <Fragment key={`${name} ${period}`}>
          {i > 0 && "; "}
          {url ? (
            <a href={url} target="_blank" rel="noreferrer">
              {name}
            </a>
          ) : (
            name
          )}
          , {period}
        </Fragment>
      ))}
      {status && `, ${status}`}
      {origins.length > 0 && ". "}
      {notes.join(" ")}
    </p>
  );
}
