import { useEffect, useRef, useState } from "react";
import type { Career, GuidePath, GuideProvenanceFields } from "./types";
import { address } from "./routes";
import { api } from "./store";
import { Notice } from "./ui";
import { useCatalogue } from "./useCatalogue";
import {
  AI_LABEL,
  guideProvenance,
  type GuideProvenance,
} from "./guideProvenance";
import {
  buildGuideRequest,
  guideReplyExtras,
  tagWords,
  type GuideReplyExtras,
  type QuizState,
} from "./guideRequest";
import { normalisePreferences } from "./preferences";
import { tagsFromAnswers } from "./quiz";
import "./guides.css";

/** What the chatbot needs to know about a career. */
type Topic = Pick<Career, "soc" | "title">;

type Source = {
  id?: string;
  name?: string;
  url?: string;
  coverage?: string;
};
type GuideResponse = GuideProvenanceFields & {
  text: string;
  sources?: Source[];
};
type Message = {
  role: "user" | "guide";
  text: string;
  sources?: Source[];
  provenance?: GuideProvenance;
  extras?: GuideReplyExtras;
  /** The quiz tags sent with the question that produced this reply. */
  profileTags?: string[];
};

/** The quiz answers kept in local storage (key "avenir.v1"), as the guide profile. */
function storedQuizState(): Omit<QuizState, "acceptsProfile"> | null {
  try {
    const prefs = normalisePreferences(
      JSON.parse(localStorage.getItem("avenir.v1") || "null"),
    );
    const tags = prefs.discovery?.tags?.length
      ? prefs.discovery.tags
      : tagsFromAnswers(prefs.answers);
    if (!tags.length && !prefs.selected.length) return null;
    return { tags, weights: prefs.weights, selected: prefs.selected };
  } catch {
    return null;
  }
}
type PendingQuestion = {
  text: string;
  history: { role: "user" | "assistant"; content: string }[];
};

const questionLimit = 2000;
const suggestions = [
  "What does the work involve?",
  "What skills can I start building?",
  "What are the routes into this career?",
  "How might AI affect the work?",
];

function sourceLinks(sources: Source[] = []) {
  const seen = new Set<string>();
  return sources.flatMap((source) => {
    if (!source || typeof source.url !== "string") return [];
    try {
      const url = new URL(source.url);
      if (
        !["https:", "http:"].includes(url.protocol) ||
        url.username ||
        url.password ||
        seen.has(url.href)
      )
        return [];
      seen.add(url.href);
      return [
        {
          url: url.href,
          name: source.name?.trim() || source.id || "Original source",
          coverage: source.coverage,
        },
      ];
    } catch {
      return [];
    }
  });
}

/** `chosen` is the SOC code in the address. It may be any catalogue job, also one outside `careers`. */
export default function Guides({
  careers,
  chosen,
}: {
  careers: Topic[];
  chosen: string | null;
}) {
  const known = careers.find((item) => item.soc === (chosen ?? careers[0].soc));
  return known ? (
    <Conversation careers={careers} career={known} />
  ) : (
    <OtherJob careers={careers} soc={chosen!} />
  );
}

function OtherJob({ careers, soc }: { careers: Topic[]; soc: string }) {
  const { jobs, error, retry } = useCatalogue();
  const job = jobs?.find((item) => item.soc === soc);
  if (job) return <Conversation careers={[job, ...careers]} career={job} />;
  if (!jobs && !error)
    return (
      <p className="guide-page wait" role="status">
        Loading the job…
      </p>
    );
  return (
    <div className="guide-page" role="alert">
      <Notice
        title={error ? "The job did not load" : "No such job"}
        text={error || "The address does not match any job in Avenir."}
      >
        {error && (
          <button type="button" className="act" onClick={retry}>
            Try again
          </button>
        )}
        <a className="act quiet" href={address("guides")}>
          Open the chatbot
        </a>
      </Notice>
    </div>
  );
}

function Conversation({
  careers,
  career,
}: {
  careers: Topic[];
  career: Topic;
}) {
  const [acceptsProfile, setAcceptsProfile] = useState(false);
  const [quiz] = useState(storedQuizState);

  useEffect(() => {
    const controller = new AbortController();
    api<{ guide_accepts_profile?: boolean }>(
      "health",
      undefined,
      controller.signal,
    )
      .then((health) =>
        setAcceptsProfile(health?.guide_accepts_profile === true),
      )
      .catch(() => setAcceptsProfile(false));
    return () => controller.abort();
  }, []);

  return (
    <div className="guide-page">
      <h1>Chatbot</h1>
      <div className="guide-layout">
        <div className="guide-careers">
          <label htmlFor="guide-career">Choose a career</label>
          <select
            id="guide-career"
            value={career.soc}
            onChange={(event) => {
              window.location.hash = address("guides", event.target.value);
            }}
          >
            {careers.map((item) => (
              <option key={item.soc} value={item.soc}>
                {item.title}
              </option>
            ))}
          </select>
          <nav aria-label="Choose a career">
            {careers.map((item) => (
              <a
                key={item.soc}
                href={address("guides", item.soc)}
                aria-current={career.soc === item.soc ? "page" : undefined}
              >
                {item.title}
              </a>
            ))}
          </nav>
          <p className="src">
            Conversations last while this page is open. Switching careers starts
            a new one.
          </p>
        </div>
        {/* A separate instance prevents a late response entering another career's conversation. */}
        <CareerGuide
          key={career.soc}
          career={career}
          quizState={quiz && { ...quiz, acceptsProfile }}
        />
      </div>
    </div>
  );
}

/** An in-app `#/...` link opens in this tab; a source URL opens in a new one. */
function GuideAnchor({ href, label }: { href: string; label: string }) {
  if (href.startsWith("#/")) return <a href={href}>{label}</a>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${label} (opens in a new tab)`}
    >
      {label}
    </a>
  );
}

function GuidePathSummary({ path }: { path: GuidePath }) {
  return (
    <section className="guide-part" aria-label="Your path">
      <h4>Your path</h4>
      <div className="guide-path">
        {path.routes.length > 0 && (
          <div>
            <h5>Routes</h5>
            <ul>
              {path.routes.map((route) => (
                <li key={route.label}>
                  {route.label}
                  {route.summary && <small>{route.summary}</small>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {path.courses.length > 0 && (
          <div>
            <h5>Courses</h5>
            <ul>
              {path.courses.map((course) => (
                <li key={course.label}>
                  {course.href ? (
                    <GuideAnchor href={course.href} label={course.label} />
                  ) : (
                    course.label
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {path.skills.length > 0 && (
          <div>
            <h5>Skills to build</h5>
            <ul>
              {path.skills.map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {path.grades_note && (
        <p>
          <strong>About grades.</strong> {path.grades_note}
        </p>
      )}
      {path.first_step && (
        <p>
          <strong>First step this month.</strong> {path.first_step}
        </p>
      )}
    </section>
  );
}

function Answer({ message }: { message: Message }) {
  const sources = sourceLinks(message.sources);
  const provenance = message.provenance ?? guideProvenance(null);
  const written = provenance.mode === "llm_grounded";
  const links = message.extras?.links ?? [];
  return (
    <article className="guide-answer">
      <h3>{written ? "Career guide" : "Prepared guide"}</h3>
      <p className="guide-text">{message.text}</p>
      <p className="src">
        {provenance.badge}.
        {written &&
          ` ${AI_LABEL}${provenance.model ? ` · ${provenance.model}` : ""}.`}
        {message.extras?.profileUsed &&
          !!message.profileTags?.length &&
          ` Using your quiz answers: ${tagWords(message.profileTags)}.`}
      </p>
      {provenance.checkedFigures.length > 0 && (
        <div className="guide-part">
          <h4>Figures matched to evidence</h4>
          <ul>
            {provenance.checkedFigures.map((figure) => (
              <li key={figure}>{figure}</li>
            ))}
          </ul>
        </div>
      )}
      {provenance.validationNote && (
        <p className="src">{provenance.validationNote}</p>
      )}
      {provenance.fallbackNote && (
        <p className="src">{provenance.fallbackNote}</p>
      )}
      {message.extras?.path && <GuidePathSummary path={message.extras.path} />}
      {links.length > 0 && (
        <div className="guide-part">
          <h4>Links for this answer</h4>
          <ul>
            {links.map((link) => (
              <li key={link.href}>
                <GuideAnchor {...link} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {sources.length > 0 && (
        <div className="guide-part">
          <h4>Sources for this answer</h4>
          <ul>
            {sources.map((source) => (
              <li key={source.url}>
                <GuideAnchor href={source.url} label={source.name} />
                {source.coverage && <small>{source.coverage}</small>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {!sources.length && !links.length && (
        <p className="src">
          No source links are available for this reply. Check details with the
          relevant course provider or employer.
        </p>
      )}
      {provenance.basedOn.length > 0 && (
        <details>
          <summary>Based on ({provenance.basedOn.length})</summary>
          <ul>
            {provenance.basedOn.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

export function CareerGuide({
  career,
  compact = false,
  embedded = false,
  quizState = null,
}: {
  career: Topic;
  compact?: boolean;
  embedded?: boolean;
  quizState?: QuizState | null;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState<PendingQuestion | null>(null);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const lastQuestion = useRef<HTMLElement>(null);
  const inputId = `guide-question-${career.soc}`;

  useEffect(() => {
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, []);

  useEffect(() => {
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    lastQuestion.current?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [messages, sending]);

  /** For buttons that go away or switch off once pressed, so the keyboard keeps its place. */
  const focusTranscript = () =>
    transcript.current?.focus({ preventScroll: true });

  async function answerQuestion(question: PendingQuestion) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setSending(true);
    setFailed(null);
    setError("");
    try {
      const body = buildGuideRequest(
        career.soc,
        question.text,
        question.history,
        quizState,
      );
      const response = await api<GuideResponse>(
        "guide",
        body,
        controller.signal,
      );
      if (controller.signal.aborted || request.current !== controller) return;
      if (typeof response.text !== "string" || !response.text.trim())
        throw new Error("The guide returned an empty reply. Please try again.");
      setMessages((previous) => [
        ...previous,
        {
          role: "guide",
          text: response.text,
          sources: Array.isArray(response.sources) ? response.sources : [],
          provenance: guideProvenance(response),
          extras: guideReplyExtras(response),
          profileTags: body.profile?.tags,
        },
      ]);
    } catch (cause) {
      if (controller.signal.aborted || request.current !== controller) return;
      setFailed(question);
      setError(
        cause instanceof Error
          ? cause.message
          : "The guide couldn't load a reply. Please try again.",
      );
    } finally {
      if (!controller.signal.aborted && request.current === controller) {
        request.current = null;
        setSending(false);
      }
    }
  }

  function send(text: string) {
    const question = text.trim();
    if (!question || question.length > questionLimit || request.current) return;
    const history: PendingQuestion["history"] = messages
      .slice(-8)
      .map((message) => ({
        role: message.role === "guide" ? "assistant" : "user",
        content: message.text,
      }));
    setMessages((previous) => [...previous, { role: "user", text: question }]);
    setInput("");
    void answerQuestion({ text: question, history });
  }

  return (
    <section
      className="guide"
      aria-labelledby={embedded ? undefined : "guide-career-title"}
      aria-label={embedded ? `Career chat about ${career.title}` : undefined}
    >
      {!embedded && (
        <header>
          <h2 id="guide-career-title">{career.title}</h2>
          {!compact && (
            <p className="intro">
              Ask about the work, pay, skills, study routes or how technology
              may change the job. Answers draw on the career information and
              sources in Avenir.
            </p>
          )}
          <p className="src">
            Use this as a starting point. Check sources and current entry
            requirements before making a decision.
          </p>
        </header>
      )}
      <div
        className="guide-transcript"
        ref={transcript}
        role="log"
        aria-label="Chatbot conversation"
        aria-live="polite"
        aria-relevant="additions text"
        aria-busy={sending}
        tabIndex={-1}
      >
        {messages.map((message, index) =>
          message.role === "user" ? (
            <article className="guide-asked" key={index} ref={lastQuestion}>
              <h3>You</h3>
              <p className="guide-text">{message.text}</p>
            </article>
          ) : (
            <Answer message={message} key={index} />
          ),
        )}
        {sending && <p role="status">Looking through the career evidence…</p>}
      </div>
      {failed && (
        <div className="guide-error" role="alert">
          <p>{error} Your question is kept above.</p>
          <button
            type="button"
            className="act quiet"
            onClick={() => {
              void answerQuestion(failed);
              focusTranscript();
            }}
          >
            Retry question
          </button>
        </div>
      )}
      {!embedded && messages.length === 0 && (
        <ul className="guide-suggestions" aria-label="Suggested questions">
          {suggestions.map((question) => (
            <li key={question}>
              <button
                type="button"
                onClick={() => {
                  send(question);
                  focusTranscript();
                }}
              >
                {question}
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          send(input);
          focusTranscript();
        }}
      >
        <label htmlFor={inputId}>Ask a question</label>
        <div>
          <textarea
            id={inputId}
            value={input}
            maxLength={questionLimit}
            rows={2}
            placeholder="What would you like to understand?"
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                send(input);
              }
            }}
          />
          <button
            type="submit"
            className="act"
            disabled={!input.trim() || sending}
            aria-label="Send question"
          >
            Send
          </button>
        </div>
      </form>
    </section>
  );
}
