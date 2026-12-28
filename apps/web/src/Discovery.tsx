import { useEffect, useRef, useState } from "react";
import type { Career, Weights } from "./types";
import { api } from "./store";
import "./discovery.css";

export type DiscoveryDraft = { answers: Record<string, string>; step: number };
export type DiscoveryResult = {
  results: Career[];
  tags: string[];
  target_soc: string | null;
  reference_soc?: string | null;
  profile_summary: string;
  notices: string[];
  method: string;
  weights: Weights;
};
type Props = {
  mode: "known" | "explore";
  careers: Career[];
  draft: DiscoveryDraft;
  onDraft: (draft: DiscoveryDraft) => void;
  onComplete: (result: DiscoveryResult) => void;
  onBack: () => void;
};
type Question = {
  id: string;
  label: string;
  text: string;
  hint: string;
  chips: string[];
};
const unsure = "I'm not sure yet";
const acknowledgement = (answer: string, id: string) => {
  if (answer === unsure) return "We can leave that open for now.";
  const subject: Record<string, string> = {
    direction: "your starting direction",
    interests: "what interests you",
    subjects: "your subjects",
    values: "what matters to you",
    skills: "the strengths you mentioned",
  };
  return `I’ll include ${subject[id] ?? "that context"} in the comparison.`;
};

export default function Discovery({
  mode,
  careers,
  draft,
  onDraft,
  onComplete,
  onBack,
}: Props) {
  const questions: Question[] = [
    ...(mode === "known"
      ? [
          {
            id: "direction",
            label: "Your direction",
            text: "What career or area are you thinking about?",
            hint: "A job title, an industry or a rough idea is enough. You can name more than one.",
            chips: careers.slice(0, 5).map((c) => c.title),
          },
        ]
      : []),
    {
      id: "interests",
      label: "Your interests",
      text:
        mode === "known"
          ? "What draws you to that direction, and what do you enjoy doing?"
          : "When do you feel most interested in what you’re doing?",
      hint: "Think about a lesson, project, hobby or moment you enjoyed. What part held your attention?",
      chips: [
        "Solving a tricky problem",
        "Making or designing something",
        "Helping someone learn",
        "Organising a team",
        "Working with numbers",
      ],
    },
    {
      id: "subjects",
      label: "Your subjects",
      text: "Which subjects are you studying, or have you enjoyed most?",
      hint: "Tell me what you like about them. You can mention subjects you’re considering too.",
      chips: [
        "Maths",
        "Computing",
        "Physics",
        "Art and design",
        "Biology",
        "Business or economics",
        "English and humanities",
      ],
    },
    {
      id: "values",
      label: "What matters",
      text: "What would make a career feel worthwhile to you?",
      hint: "You can care about several things. Tell me if one matters more, or if there’s something you want to avoid.",
      chips: [
        "Enjoying the daily work",
        "Good pay",
        "Long-term demand",
        "A manageable schedule",
        "Making a useful impact",
        "Room to keep learning",
      ],
    },
    {
      id: "skills",
      label: "Your strengths",
      text: "What skills or personal strengths would you like to use or develop?",
      hint: "Include practical skills and how you work with people. Examples from school, hobbies or part-time work count; you don’t need experience yet.",
      chips: [
        "Coding or digital tools",
        "Maths and data",
        "Drawing or design",
        "Listening and explaining",
        "Practical problem-solving",
        "Teamwork",
      ],
    },
  ];
  const step = Math.max(0, Math.min(draft.step, questions.length));
  const question = questions[step];
  const complete = step === questions.length;
  const [answer, setAnswer] = useState(
    question ? (draft.answers[question.id] ?? "") : "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const composer = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current?.abort();
    };
  }, []);
  useEffect(() => {
    setAnswer(question ? (draft.answers[question.id] ?? "") : "");
    setError("");
    if (step > 0) window.scrollTo(0, 0);
    // After the page frame has put the focus on the whole page.
    const id = setTimeout(() =>
      (composer.current ?? heading.current)?.focus({ preventScroll: true }),
    );
    return () => clearTimeout(id);
  }, [step, mode]);

  function send() {
    if (!question || !answer.trim() || busy) return;
    onDraft({
      answers: { ...draft.answers, [question.id]: answer.trim() },
      step: step + 1,
    });
  }
  function editPrevious() {
    request.current?.abort();
    setBusy(false);
    setError("");
    onDraft({ ...draft, step: Math.max(0, step - 1) });
  }
  async function findCareers() {
    if (busy) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const result = await api<DiscoveryResult>(
        "discovery",
        { mode, answers: draft.answers },
        controller.signal,
      );
      if (mounted.current && !controller.signal.aborted) onComplete(result);
    } catch (cause) {
      if (mounted.current && !controller.signal.aborted)
        setError(
          cause instanceof Error
            ? cause.message
            : "We couldn’t compare your answers. Please try again.",
        );
    } finally {
      if (mounted.current && !controller.signal.aborted) setBusy(false);
    }
  }
  const chips = question ? [...question.chips, unsure] : [];
  const chosen = answer.split(/\s*;\s*/).filter(Boolean);
  const toggle = (chip: string) => {
    if (chosen.includes(chip))
      return setAnswer(chosen.filter((part) => part !== chip).join("; "));
    if (chip === unsure) return setAnswer(unsure);
    setAnswer([...chosen.filter((part) => part !== unsure), chip].join("; "));
  };

  return (
    <div className="beside talk">
      <section className="read" aria-labelledby="discovery-question">
        {step > 0 && (
          <p className="talk-heard">
            {acknowledgement(
              draft.answers[questions[step - 1].id] ?? unsure,
              questions[step - 1].id,
            )}
          </p>
        )}
        <h1 id="discovery-question" ref={heading} tabIndex={-1}>
          {question ? question.text : "Ready to compare careers"}
        </h1>
        {question ? (
          <>
            <p className="intro" id="discovery-hint">
              {question.hint}
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                send();
              }}
            >
              <div
                className="talk-ideas"
                role="group"
                aria-label="Ideas to add to your answer"
              >
                {chips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    aria-pressed={chosen.includes(chip)}
                    onClick={() => toggle(chip)}
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <label htmlFor="discovery-answer">Your answer</label>
              <textarea
                id="discovery-answer"
                ref={composer}
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                maxLength={
                  ["direction", "subjects", "values"].includes(question.id)
                    ? 1000
                    : 2000
                }
                rows={3}
                placeholder="Write in your own words, or add a few ideas above…"
                aria-describedby="discovery-question discovery-hint discovery-keys"
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    (event.metaKey || event.ctrlKey)
                  ) {
                    event.preventDefault();
                    send();
                  }
                }}
              />
              <p className="src" id="discovery-keys">
                Choose several ideas, then send. ⌘ or Ctrl + Enter also sends.
              </p>
              <div className="acts">
                <button className="act" disabled={!answer.trim()}>
                  Send answer
                </button>
                <button
                  type="button"
                  className="act quiet"
                  onClick={step > 0 ? editPrevious : onBack}
                >
                  {step > 0 ? "Edit previous answer" : "Back"}
                </button>
              </div>
            </form>
          </>
        ) : (
          <div aria-busy={busy}>
            <p className="intro">
              Avenir compares your interests, subjects, priorities and strengths
              with the careers in our collection. These are starting points to
              explore, not a verdict about you.
            </p>
            {error && (
              <p className="talk-error" role="alert">
                {error} Your answers are saved here.
              </p>
            )}
            <div className="acts">
              <button className="act" onClick={findCareers} disabled={busy}>
                {busy
                  ? "Comparing your answers…"
                  : error
                    ? "Try again"
                    : "Show careers"}
              </button>
              <button
                className="act quiet"
                onClick={editPrevious}
                disabled={busy}
              >
                Edit previous answer
              </button>
            </div>
          </div>
        )}
      </section>
      <aside className="read talk-so-far" aria-label="Conversation progress">
        <h2>
          {complete
            ? "All your answers"
            : `Question ${step + 1} of ${questions.length}`}
        </h2>
        <p>A few questions about you, then three careers worth exploring.</p>
        <ol>
          {questions.map((q, i) => (
            <li key={q.id} aria-current={i === step ? "step" : undefined}>
              <b>{q.label}</b>
              {i < step && (
                <>
                  <span>{q.text}</span>
                  <p>{draft.answers[q.id] ?? unsure}</p>
                </>
              )}
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
