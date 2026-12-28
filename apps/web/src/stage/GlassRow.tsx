import { useCallback, useId, useLayoutEffect, useRef } from "react";
import { getCrowd } from "./crowd";
import { useStageMode } from "./Floor";
import type { JobPair } from "./job";
import { questions } from "./questions";
import { createRow, type Picture, type Row } from "./row";
import "./stage.css";

/** Small crowds for a row that offers the four questions. */
export function useCrowdPictures(two: JobPair): Picture {
  const mode = useStageMode();
  const figures = JSON.stringify(two);
  return useCallback(
    (index, width, height) =>
      getCrowd().picture(questions[index].topic, two, width, height),
    // Taken again only when a figure changes or the 3D is lost.
    [figures, mode === "flat"],
  );
}

/** The dark piece on its own, for a choice that has been answered. */
export const pictureOfYou = (width: number, height: number) =>
  getCrowd().pictureOfYou(width, height);

/** Radio buttons with a block of glass that slides over them. The app has one glass, so show one row at a time. */
export default function GlassRow({
  label,
  choices,
  index,
  picture,
  onPass,
  onChoose,
  className = "",
}: {
  label: string;
  choices: readonly string[];
  /** The choice the glass rests on. */
  index: number;
  /** Gives the small picture for a choice. Keep it with useCallback: a new function takes every picture again. */
  picture: Picture;
  /** Runs as the glass passes over a choice, before it is let go. */
  onPass?: (index: number) => void;
  /** Runs when a choice is made. */
  onChoose: (index: number) => void;
  className?: string;
}) {
  const name = useId();
  const root = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLSpanElement>(null);
  const holder = useRef<HTMLSpanElement>(null);
  const row = useRef<Row | null>(null);
  const latest = useRef({ index, picture, onPass, onChoose });
  latest.current = { index, picture, onPass, onChoose };

  const words = choices.join("\n");
  useLayoutEffect(() => {
    const created = createRow(
      {
        root: root.current!,
        pane: pane.current!,
        glassHolder: holder.current!,
        labels: [...root.current!.querySelectorAll("label")],
      },
      {
        picture: (...size) => latest.current.picture(...size),
        onPass: (passed) => latest.current.onPass?.(passed),
        onChoose: (chosen) => latest.current.onChoose(chosen),
      },
      latest.current.index,
    );
    row.current = created;
    return () => created.end();
  }, [words]);

  const taken = useRef(picture);
  useLayoutEffect(() => {
    if (taken.current === picture) return;
    taken.current = picture;
    row.current?.refresh();
  }, [picture]);
  useLayoutEffect(() => row.current?.choose(index), [index]);

  return (
    <div
      ref={root}
      className={`glass-row ${className}`}
      role="radiogroup"
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${choices.length}, 1fr)` }}
    >
      {choices.map((choice, i) => (
        <label key={choice}>
          <input
            type="radio"
            name={name}
            value={i}
            defaultChecked={i === index}
          />
          <i className="glass-picture" />
          <b>{choice}</b>
        </label>
      ))}
      <span ref={pane} className="glass-pane" />
      <span ref={holder} className="glass-holder" aria-hidden="true" />
    </div>
  );
}
