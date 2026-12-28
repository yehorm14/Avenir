import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { jobFigures } from "./jobFigures";
import { questions, tagsFromAnswers } from "./quiz";
import Floor, { useStageMode } from "./stage/Floor";
import GlassRow, { pictureOfYou } from "./stage/GlassRow";
import type { StageJob } from "./stage/job";
import { api } from "./store";
import type { Career, Preferences } from "./types";
import { JobNames } from "./ui";
import { useCatalogue } from "./useCatalogue";
import "./quiz.css";

const last = questions.length - 1;
/** The second click of a double click lands on the next question and must not answer it. */
const DOUBLE_CLICK = 500;
const numbers = questions.map((_, i) => String(i + 1));

/** The two best matches for the answers so far, or none while there is nothing to show. */
function useClosestTwo({ answers, weights }: Preferences) {
  const { jobs } = useCatalogue();
  const [socs, setSocs] = useState<string[]>([]);
  useEffect(() => {
    const tags = tagsFromAnswers(answers);
    if (!tags.length) return setSocs([]);
    const controller = new AbortController();
    const id = setTimeout(
      () =>
        api<{ results: Career[] }>(
          "matches",
          { tags, weights },
          controller.signal,
        )
          .then(({ results }) =>
            setSocs(results.slice(0, 2).map((job) => job.soc)),
          )
          // A side picture: the quiz goes on without it, and old jobs are not shown as the closest.
          .catch(() => controller.signal.aborted || setSocs([])),
      250,
    );
    return () => {
      clearTimeout(id);
      controller.abort();
    };
  }, [answers, weights]);
  const two = socs.flatMap((soc) => jobs?.find((job) => job.soc === soc) ?? []);
  return two.length === 2 ? two.map(jobFigures) : null;
}

export default function QuizPage({
  prefs,
  update,
  finish,
}: {
  prefs: Preferences;
  update: (p: Partial<Preferences>) => void;
  finish: (answers: Preferences["answers"]) => void;
}) {
  // A finished quiz stores the end position. Reopening it should let the
  // learner review their answers from the start, rather than strand them.
  const step = prefs.step <= last ? prefs.step : 0;
  const [passing, setPassing] = useState<number | null>(null);
  const shown = passing ?? step;
  const question = questions[shown];
  const answered = questions.map((q) => prefs.answers[q.id] !== undefined);

  const heading = useRef<HTMLHeadingElement>(null);
  const movedByGlass = useRef(false);
  useEffect(() => {
    if (movedByGlass.current) {
      // The focus stays on the glass, so the arrow keys can go on.
      movedByGlass.current = false;
      heading.current?.scrollIntoView({ block: "nearest" });
      return;
    }
    window.scrollTo(0, 0);
    // After the page frame has put the focus on the whole page.
    const id = setTimeout(() =>
      heading.current?.focus({ preventScroll: true }),
    );
    return () => clearTimeout(id);
  }, [step]);
  const flat = useStageMode() === "flat";
  const picture = useCallback(
    (index: number, width: number, height: number) =>
      answered[index] ? pictureOfYou(width, height) : null,
    [answered.join(), flat],
  );
  const closest = useClosestTwo(prefs);
  const two: [StageJob | null, StageJob | null] = closest
    ? [closest[0], closest[1]]
    : [null, null];

  const lastClick = useRef(-DOUBLE_CLICK);
  const answer = (event: MouseEvent, option: number) => {
    const fromPointer = event.detail > 0;
    if (fromPointer && event.timeStamp - lastClick.current < DOUBLE_CLICK)
      return;
    if (fromPointer) lastClick.current = event.timeStamp;
    const answers = { ...prefs.answers, [question.id]: option };
    const next =
      shown < last
        ? shown + 1
        : questions.findIndex(({ id }) => answers[id] === undefined);
    if (next < 0) return finish(answers);
    setPassing(null);
    update({ answers, step: next });
  };
  return (
    <div className="beside quiz">
      <div className="read">
        <h1 ref={heading} tabIndex={-1}>
          {question.title}
        </h1>
        <p className="intro">
          Question {shown + 1} of {questions.length}. This is a way to explore,
          not a tested assessment.
        </p>
        <div
          className="opts"
          role="group"
          aria-label={question.title}
          key={question.id}
        >
          {question.options.map((option, i) => (
            <button
              key={option.text}
              aria-pressed={prefs.answers[question.id] === i}
              onClick={(event) => answer(event, i)}
            >
              <b>{option.text}</b>
              {option.detail}
            </button>
          ))}
        </div>
        <GlassRow
          className="many"
          label="Question"
          choices={numbers}
          index={step}
          picture={picture}
          onPass={setPassing}
          onChoose={(index) => {
            movedByGlass.current = index !== step;
            setPassing(null);
            update({ step: index });
          }}
        />
        <p className="src">
          A dark piece marks each question you have answered. Slide the glass to
          go back to one.
        </p>
      </div>
      <Floor
        className="quiz-floor"
        topic={closest ? "people" : "plan"}
        two={two}
        done={0.5}
        above={
          <div aria-live="polite">{closest && <JobNames two={two} />}</div>
        }
      >
        <p>
          {closest
            ? "The two closest jobs so far."
            : "This is you. The two closest jobs join you as you answer."}
        </p>
      </Floor>
    </div>
  );
}
