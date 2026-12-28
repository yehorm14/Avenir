import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { money } from "./money";
import { findJobs, jobFigures } from "./jobFigures";
import type { CareerSummary } from "./types";

const LIST_HEIGHT = 340;
const EDGE = 12;

/** Opens the list upwards when it does not fit below, and keeps it inside the part of the screen
 *  that a phone's keyboard leaves free. */
function useRoomFor(open: boolean) {
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ up: false, height: LIST_HEIGHT });
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const { top, bottom } = box.current!.getBoundingClientRect();
      const screen = window.visualViewport;
      const start = screen?.offsetTop ?? 0;
      const header =
        document.querySelector(".site-head")?.getBoundingClientRect().bottom ??
        0;
      const above = top - Math.max(start, header) - EDGE;
      const below =
        start + (screen?.height ?? window.innerHeight) - bottom - EDGE;
      const up = below < LIST_HEIGHT && above > below;
      setPlace({ up, height: Math.min(LIST_HEIGHT, up ? above : below) });
    };
    measure();
    const listening = new AbortController();
    const { signal } = listening;
    window.addEventListener("scroll", measure, { signal, passive: true });
    window.addEventListener("resize", measure, { signal });
    window.visualViewport?.addEventListener("resize", measure, { signal });
    return () => listening.abort();
  }, [open]);
  return { box, ...place };
}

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
  const { box, up, height } = useRoomFor(open);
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
    <div ref={box} className="finder" data-up={up || undefined}>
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
        tabIndex={-1}
        aria-label="Jobs"
        hidden={!found.length}
        style={{ maxHeight: height }}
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
