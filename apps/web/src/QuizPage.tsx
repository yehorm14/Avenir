import { useEffect, useRef } from "react";
import { Icon } from "./icons";
import { questions } from "./quiz";
import type { Preferences } from "./types";

export default function QuizPage({
  prefs,
  update,
  finish,
}: {
  prefs: Preferences;
  update: (p: Partial<Preferences>) => void;
  finish: () => void;
}) {
  // A finished quiz stores the end position. Reopening it should let the
  // learner review their answers from the start, rather than strand them.
  const step = prefs.step < questions.length ? prefs.step : 0,
    q = questions[step];
  const answered = prefs.answers[q.id];
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);
  return (
    <section className="quiz-container" key={q.id}>
      <div className="quiz-progress">
        {step > 0 && (
          <button
            className="text-button"
            onClick={() => update({ step: step - 1 })}
          >
            <Icon name="back" size={16} /> Previous question
          </button>
        )}
        <span>
          Question {step + 1} of {questions.length}
        </span>
      </div>
      <div className="progress-track">
        <i style={{ width: `${((step + 1) / questions.length) * 100}%` }} />
      </div>
      <h1 ref={headingRef} tabIndex={-1}>
        {q.title}
      </h1>
      <div className="quiz-options" role="radiogroup" aria-label={q.title}>
        {q.options.map((o, i) => (
          <button
            role="radio"
            aria-checked={answered === i}
            tabIndex={i === (answered ?? 0) ? 0 : -1}
            key={o.text}
            className={`quiz-option ${answered === i ? "is-selected" : ""}`}
            onClick={() => update({ answers: { ...prefs.answers, [q.id]: i } })}
            onKeyDown={(e) => {
              if (
                ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(
                  e.key,
                )
              ) {
                e.preventDefault();
                const next =
                  (i +
                    (e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 1) +
                    q.options.length) %
                  q.options.length;
                update({ answers: { ...prefs.answers, [q.id]: next } });
                (
                  e.currentTarget.parentElement?.children[next] as HTMLElement
                )?.focus();
              }
            }}
          >
            <span className="option-letter">{String.fromCharCode(65 + i)}</span>
            <span>
              <b>{o.text}</b>
              <small>{o.detail}</small>
            </span>
            <span className="radio-circle">
              {answered === i && <Icon name="check" size={14} />}
            </span>
          </button>
        ))}
      </div>
      <div className="quiz-footer">
        <button
          className="button primary"
          disabled={answered === undefined}
          onClick={() =>
            step === questions.length - 1
              ? finish()
              : update({ step: step + 1 })
          }
        >
          {step === questions.length - 1 ? "Finish quiz" : "Continue"}
          <Icon name="arrow" size={18} />
        </button>
      </div>
      <p className="fine-print">
        The quiz explores work interests; it is not a validated psychological
        assessment.
      </p>
    </section>
  );
}
