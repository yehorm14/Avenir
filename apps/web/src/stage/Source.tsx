import { Fragment } from "react";
import type { SourceLine } from "./sourceLine";

/** The source of a figure as one line of text, with links to the publishers. */
export default function Source({ line }: { line: SourceLine }) {
  const { origins, notes } = line;
  return (
    <p className="src">
      {origins.map(({ name, url, period, status }, i) => (
        <Fragment key={`${name} ${period} ${status}`}>
          {i > 0 && "; "}
          {url ? (
            <a href={url} target="_blank" rel="noreferrer">
              {name}
            </a>
          ) : (
            name
          )}
          , {period}, {status}
        </Fragment>
      ))}
      {origins.length > 0 && ". "}
      {notes.join(" ")}
    </p>
  );
}
