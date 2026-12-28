import type { Page } from "./types";

export const pageNames: Record<Page, string> = {
  discover: "Compare",
  "computer-science": "Computer Science",
  finance: "Finance",
  conversation: "Your conversation",
  quiz: "Quiz",
  jobs: "Jobs",
  matches: "Your matches",
  overview: "My plan",
  path: "Your pathway",
  opportunities: "Opportunities",
  guides: "Chatbot",
  evidence: "The evidence",
  blackrock: "BlackRock",
};

/** The main menu. Each entry stays marked on every page of its section. */
export const menu: { page: Page; section: Page[] }[] = [
  { page: "discover", section: ["discover", "blackrock"] },
  { page: "jobs", section: ["jobs", "computer-science", "finance"] },
  { page: "quiz", section: ["quiz", "conversation", "matches"] },
  {
    page: "overview",
    section: ["overview", "path", "opportunities", "evidence"],
  },
  { page: "guides", section: ["guides"] },
];

export const planPages: Page[] = [
  "overview",
  "matches",
  "path",
  "opportunities",
  "evidence",
];

/** `detail` is the SOC code in `#/jobs/2134` and `#/guides/2134`, or the view in `#/finance/compare`. */
export type Route = { page: Page; detail: string | null };

/** An old address of a career inside a subject, `#/finance/2422`, now opens that job. */
const subjectCareer = /^#?\/?(?:computer-science|finance)\/(\d{4})(\/compare)?/;

export function readRoute(hash: string): Route {
  const career = subjectCareer.exec(hash);
  if (career && !career[2]) return { page: "jobs", detail: career[1] };
  const [name, first] = hash.replace(/^#\/?/, "").split("/");
  const detail = career ? "compare" : first;
  return Object.keys(pageNames).includes(name)
    ? { page: name as Page, detail: detail || null }
    : { page: "discover", detail: null };
}

export const address = (page: Page, detail?: string) =>
  `#/${page}${detail ? `/${detail}` : ""}`;
