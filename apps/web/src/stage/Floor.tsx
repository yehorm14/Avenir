import {
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { clamp, type Topic } from "./arrangements";
import { getCrowd, type Placed, type StageMode } from "./crowd";
import FloorLabels from "./FloorLabels";
import { pieceCount, WORKERS_PER_PIECE, type JobPair } from "./job";
import { describeCrowds } from "./questions";
import "./stage.css";

const subscribe = (listener: () => void) => getCrowd().subscribe(listener);
const readMode = () => getCrowd().mode();
const modeOnServer = (): StageMode => "still";
export const useStageMode = () =>
  useSyncExternalStore(subscribe, readMode, modeOnServer);

/** The big crowd for one or two jobs. The app has one, so show one Floor at a time.
 *  It fills the height its page gives it. */
export default function Floor({
  topic,
  two,
  done = 0,
  label,
  above,
  children,
  className = "",
}: {
  topic: Topic;
  two: JobPair;
  /** For the plan: how far the dark piece has walked, from 0 to 1. */
  done?: number;
  /** The picture in words. Without it the figures themselves are read out. */
  label?: string;
  /** What stands on the floor above the crowd, such as the job names. */
  above?: ReactNode;
  /** What stands under the key. */
  children?: ReactNode;
  className?: string;
}) {
  const floor = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const pushedTo = useRef<number | null>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const mode = useStageMode();

  useLayoutEffect(
    () =>
      getCrowd().enter({
        floor: floor.current!,
        slot: slot.current!,
        holder: holder.current!,
        onPlaced: setPlaced,
      }),
    [],
  );
  const shown = JSON.stringify([topic, two, done]);
  useLayoutEffect(
    () => getCrowd().show({ topic, jobs: two, done }),
    // The same figures in a new object must not send the crowd off again.
    [shown],
  );

  /** Left and right arrows walk a finger through the crowd. */
  const pushByKey = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -0.05, ArrowRight: 0.05 }[event.key];
    if (!step) return;
    event.preventDefault();
    const from = pushedTo.current ?? (step > 0 ? 0 : 1);
    pushedTo.current = clamp(from + step, 0, 1);
    getCrowd().pushAt(pushedTo.current, 0.55);
  };

  return (
    <div ref={floor} className={`stage-floor ${className}`}>
      <div ref={holder} className="stage-holder" />
      {above && <div className="stage-above">{above}</div>}
      <div
        ref={slot}
        className="stage-slot"
        role="img"
        aria-label={label ?? describeCrowds(topic, two)}
      >
        <div className="stage-labels">
          {placed && <FloorLabels placed={placed} />}
        </div>
      </div>
      <div className="stage-foot">
        {two.some((job) => pieceCount(job) > 0) && (
          <p className="stage-key">
            Each piece is {WORKERS_PER_PIECE.toLocaleString("en-GB")} workers.
            {mode === "moving" && (
              <>
                {" "}
                <button
                  type="button"
                  className="stage-push"
                  onClick={() => getCrowd().sweep()}
                  onKeyDown={pushByKey}
                >
                  Push them
                </button>
              </>
            )}
          </p>
        )}
        {children}
      </div>
    </div>
  );
}
