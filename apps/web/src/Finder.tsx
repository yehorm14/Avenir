import { useId, useRef, useState, type KeyboardEvent } from "react";
import { money } from "./Charts";
import { findJobs, jobFigures } from "./jobFigures";
import type { CareerSummary } from "./types";

/** A search box over the catalogue: type or use the arrow keys, Enter picks, Escape closes.
 *  A page that filters by the same words passes `text` and `onText`. */
export default function Finder({
  label,
  jobs,
  onPick,
  text: given,
  onText,
}: {
  label: string;
  jobs: CareerSummary[];
  onPick: (soc: string) => void;
  text?: string;
  onText?: (text: string) => void;
}) {
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const [typed, setTyped] = useState("");
  const text = given ?? typed;
  const setText = onText ?? setTyped;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const found = open ? findJobs(jobs, text) : [];

  const show = (typed: string) => {
    setText(typed);
    setOpen(true);
    setActive(typed.trim() ? 0 : -1);
  };
  const pick = (job: CareerSummary) => {
    setText("");
    setOpen(false);
    onPick(job.soc);
  };
  const move = (step: 1 | -1) => {
    if (!open) return show(text);
    const next = Math.max(0, Math.min(found.length - 1, active + step));
    setActive(next);
    list.current?.children[next]?.scrollIntoView({ block: "nearest" });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") setOpen(false);
    else if (event.key === "Enter" && found[active]) pick(found[active]);
    else if (event.key === "ArrowDown") move(1);
    else if (event.key === "ArrowUp") move(-1);
    else return;
    event.preventDefault();
  };

  return (
    <div className="finder">
      <input
        type="text"
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={found.length > 0}
        aria-controls={`${id}list`}
        aria-activedescendant={
          found[active] ? `${id}${found[active].soc}` : undefined
        }
        autoComplete="off"
        spellCheck={false}
        placeholder={label}
        value={text}
        onFocus={() => show(text)}
        onClick={() => !open && show(text)}
        onChange={(event) => show(event.target.value)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      <ul
        ref={list}
        id={`${id}list`}
        role="listbox"
        aria-label="Jobs"
        hidden={!found.length}
        onMouseDown={(event) => event.preventDefault()}
      >
        {found.map((job, index) => (
          <li
            key={job.soc}
            id={`${id}${job.soc}`}
            role="option"
            aria-selected={index === active}
            onClick={() => pick(job)}
          >
            <span>{job.title}</span> <span>{money(jobFigures(job).pay)}</span>
          </li>
        ))}
      </ul>
      <p role="status" className={found.length ? "sr-only" : "nothing"}>
        {open &&
          text.trim() &&
          (found.length
            ? `${found.length} ${found.length === 1 ? "job" : "jobs"} found`
            : "No job matches that. Try a shorter word.")}
      </p>
    </div>
  );
}
