import { lazy, useEffect, useRef, useState, type MouseEvent } from "react";
import type { Bootstrap, Career, Page, Preferences, Weights } from "./types";
import {
  address,
  menu,
  pageNames,
  planPages,
  readRoute,
  type Route,
} from "./routes";
import { api, initial, usePreferences } from "./store";
import { loadStash, saveStash } from "./planStash";
import { questions, tagsFromAnswers } from "./quiz";
import { allOpportunities, getCareerContent } from "./content";
import { buildPlanDocument, resolvePlanRoute } from "./planDocument";
import { directPlanSocs } from "./careerValue";
import { Notice } from "./ui";
import Matches, { NoMatches } from "./Matches";
import MyPlan, { NoPlan } from "./MyPlan";
import Opportunities from "./Opportunities";
import Pathway from "./Pathway";
import QuizPage from "./QuizPage";
import GuidedExample from "./GuidedExample";
import {
  amiraAnswers,
  examplePreferences,
  isExampleProfile,
  stashForExample,
} from "./exampleProfile";
import WaysIn from "./WaysIn";
import Compare from "./Compare";
import Jobs from "./Jobs";
import Discovery, { type DiscoveryResult } from "./Discovery";
import { examplePair } from "./comparePair";
import LatePage from "./LatePage";

const EmployerPulse = lazy(() => import("./EmployerPulse"));
const Evidence = lazy(() => import("./Evidence"));
const Guides = lazy(() => import("./Guides"));
const SubjectPage = lazy(() => import("./SubjectPage"));

// Changes that start the visitor's own discovery or quiz, which ends the example profile.
const ownDiscoveryKeys: (keyof Preferences)[] = [
  "discovery",
  "completed",
  "answers",
  "step",
];

export default function App() {
  const [prefs, setPrefs] = usePreferences();
  const [route, setRoute] = useState<Route>(() =>
    readRoute(window.location.hash),
  );
  const { page, detail } = route;
  const pageRef = useRef(page);
  pageRef.current = page;
  const [data, setData] = useState<Bootstrap | null>(null);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [matches, setMatches] = useState<Career[]>([]);
  const [ranking, setRanking] = useState(false);
  const [matchError, setMatchError] = useState("");
  const [rankAgain, setRankAgain] = useState(0);
  const [toast, setToast] = useState("");
  const [amiraBusy, setAmiraBusy] = useState(false);
  const [amiraError, setAmiraError] = useState("");
  // The stash lives in memory too, so a blocked or full localStorage cannot lose the visitor's plan.
  const stashRef = useRef<Preferences | null>(null);
  const [hasStash, setHasStash] = useState(() => {
    stashRef.current = loadStash();
    return stashRef.current !== null;
  });
  const writeStash = (plan: Preferences | null) => {
    stashRef.current = plan;
    saveStash(plan);
    setHasStash(plan !== null);
  };
  // Latest preferences, for handlers that finish after an await.
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  /**
   * Leaving the example any way other than its banner (own quiz, a dashboard choice):
   * returns the plan to build on (the stashed own plan, or a clean one) so sample
   * choices never carry over, or null when the example is not open.
   */
  const takeOwnPlan = (): Preferences | null => {
    if (!isExampleProfile(prefsRef.current)) return null;
    const own = stashRef.current ?? structuredClone(initial);
    writeStash(null);
    return { ...own, compare: prefsRef.current.compare };
  };
  // A pending example request is cancelled once the visitor navigates elsewhere.
  const amiraRequest = useRef<AbortController | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const focusMain = () =>
    setTimeout(() => mainRef.current?.focus({ preventScroll: true }), 0);
  const go = (p: Page, detail?: string) => {
    amiraRequest.current?.abort();
    amiraRequest.current = null;
    setRoute({ page: p, detail: detail ?? null });
    window.location.hash = address(p, detail);
    window.scrollTo(0, 0);
    focusMain();
  };
  /** A link to the page that is already open changes no address, so it goes to the top by itself. */
  const backToTop = (event: MouseEvent<HTMLElement>) => {
    const link = (event.target as Element).closest("a");
    if (link?.hash !== window.location.hash) return;
    window.scrollTo(0, 0);
    focusMain();
  };
  useEffect(() => {
    const followAddress = () => {
      amiraRequest.current?.abort();
      amiraRequest.current = null;
      const next = readRoute(window.location.hash);
      if (next.page !== pageRef.current) focusMain();
      setRoute(next);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", followAddress);
    return () => window.removeEventListener("hashchange", followAddress);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoadError("");
    api<Bootstrap>("bootstrap", undefined, controller.signal)
      .then(setData)
      .catch((e) => {
        if (e.name !== "AbortError") setLoadError(e.message);
      });
    return () => controller.abort();
  }, [reload]);
  useEffect(() => {
    if (!prefs.completed || !data) return;
    const controller = new AbortController();
    setRanking(true);
    setMatchError("");
    const id = setTimeout(
      () =>
        api<{ results: Career[] }>(
          "matches",
          {
            tags: prefs.discovery?.tags ?? tagsFromAnswers(prefs.answers),
            weights: prefs.weights,
          },
          controller.signal,
        )
          .then((r) => {
            const reference =
              prefs.discovery?.referenceSoc ?? prefs.discovery?.targetSoc;
            const ordered = reference
              ? [
                  ...r.results.filter((c) => c.soc === reference),
                  ...r.results.filter((c) => c.soc !== reference),
                ]
              : r.results;
            setMatches(ordered);
            setRanking(false);
          })
          .catch((e) => {
            if (e.name !== "AbortError") {
              setMatchError(e.message);
              setRanking(false);
            }
          }),
      130,
    );
    return () => {
      clearTimeout(id);
      controller.abort();
    };
  }, [
    prefs.completed,
    prefs.answers,
    prefs.discovery?.tags,
    prefs.discovery?.targetSoc,
    prefs.discovery?.referenceSoc,
    prefs.weights,
    data,
    rankAgain,
  ]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(id);
  }, [toast]);
  const update = (change: Partial<Preferences>) => {
    // Starting the visitor's own discovery or quiz ends the example: build on their own plan.
    const own = ownDiscoveryKeys.some((key) => key in change)
      ? takeOwnPlan()
      : null;
    setPrefs((p) => ({ ...(own ?? p), ...change }));
  };
  // The quiz and the conversation always hold the visitor's own answers, also while the example is open.
  const isExample = isExampleProfile(prefs);
  const own = isExample ? (stashRef.current ?? initial) : prefs;
  const careers = data?.careers ?? [];
  const selected = prefs.selected
    .map(
      (id) =>
        matches.find((c) => c.soc === id) ?? careers.find((c) => c.soc === id),
    )
    .filter((c): c is Career => !!c);
  const primary = selected[0];
  const choose = (c: Career) => {
    if (prefs.selected.includes(c.soc)) {
      update({ selected: prefs.selected.filter((id) => id !== c.soc) });
      return;
    }
    if (prefs.selected.length >= 3) {
      setToast("Your three choices are full. Remove one to choose another.");
      return;
    }
    update({ selected: [...prefs.selected, c.soc] });
    setToast(`${c.title} added as choice ${prefs.selected.length + 1}.`);
  };
  const start = (mode: "known" | "explore" = "explore") => {
    const base = takeOwnPlan() ?? prefs;
    const existing = base.discovery;
    setPrefs({
      ...base,
      discovery:
        existing?.mode === mode ? existing : { mode, answers: {}, step: 0 },
    });
    go("conversation");
  };
  const exploreCareer = (career: Career) => {
    update({
      discovery: {
        mode: "known",
        answers: { direction: career.title },
        step: 1,
      },
    });
    go("conversation");
  };
  const finish = (answers: Preferences["answers"]) => {
    // After "Start again" the old result must not stand under the new answers.
    if (!prefs.completed || isExample) setMatches([]);
    update({
      answers,
      completed: true,
      step: questions.length,
      discovery: undefined,
    });
    go("matches");
  };
  const completeDiscovery = (result: DiscoveryResult) => {
    const ownPlan = takeOwnPlan();
    setPrefs((latest) => {
      const p = ownPlan ?? latest;
      return {
        ...p,
        completed: true,
        answers: {},
        weights: result.weights,
        discovery: {
          mode: p.discovery?.mode ?? "explore",
          answers: p.discovery?.answers ?? {},
          step: p.discovery?.step ?? 0,
          tags: result.tags,
          targetSoc: result.target_soc,
          referenceSoc: result.reference_soc,
          summary: result.profile_summary,
          notices: result.notices,
        },
      };
    });
    setMatches(result.results);
    go("matches");
  };
  const startAmira = async () => {
    if (amiraBusy) return;
    const controller = new AbortController();
    amiraRequest.current = controller;
    setAmiraBusy(true);
    setAmiraError("");
    try {
      const result = await api<DiscoveryResult>(
        "discovery",
        { mode: "known", answers: amiraAnswers },
        controller.signal,
      );
      // The visitor left the home page while the sample was loading: keep their plan.
      if (controller.signal.aborted || amiraRequest.current !== controller)
        return;
      amiraRequest.current = null;
      const reference = result.reference_soc ?? result.target_soc;
      const socs = [
        ...new Set([reference, ...result.results.map((c) => c.soc)]),
      ].filter((soc): soc is string => !!soc);
      // Keep the visitor's own plan aside and build the sample from a clean state.
      writeStash(stashForExample(prefsRef.current, stashRef.current));
      const clean = { ...initial, compare: prefsRef.current.compare };
      setPrefs(
        examplePreferences(clean, {
          weights: result.weights,
          selected: socs,
          discovery: {
            mode: "known",
            answers: amiraAnswers,
            step: 5,
            tags: result.tags,
            targetSoc: result.target_soc,
            referenceSoc: result.reference_soc,
            summary: result.profile_summary,
            notices: result.notices,
          },
        }),
      );
      setMatches(result.results);
      go("matches");
    } catch (cause) {
      if (controller.signal.aborted) return;
      setAmiraError(
        cause instanceof Error
          ? cause.message
          : "We couldn’t compare careers. Try again.",
      );
    } finally {
      if (amiraRequest.current === controller) amiraRequest.current = null;
      setAmiraBusy(false);
    }
  };
  const useCareer = (career: Career, destination: Page, weights?: Weights) => {
    // Subject exploration does not imply a completed quiz or a personal match.
    const own = takeOwnPlan();
    setPrefs((latest) => ({
      ...(own ?? latest),
      ...(weights ? { weights } : {}),
      completed: false,
      selected: [
        career.soc,
        ...(own ?? latest).selected.filter((soc) => soc !== career.soc),
      ].slice(0, 3),
    }));
    go(destination);
  };
  const resetPlan = () => {
    writeStash(null);
    setPrefs(structuredClone(initial));
    setMatches([]);
    go("discover");
    setToast("Saved plan cleared from this browser.");
  };
  // Leaving the example restores the visitor's own plan, or starts fresh if there was none.
  const leaveExample = () => {
    const stash = stashRef.current;
    const { compare } = prefs;
    if (!stash) {
      resetPlan();
      update({ compare });
      return;
    }
    writeStash(null);
    setPrefs({ ...stash, compare });
    setMatches([]);
    go("overview");
    setToast("Your own plan is back.");
  };
  const exportPlan = () => {
    if (!primary || !data) return;
    const body = buildPlanDocument({
      careers: selected,
      preferences: prefs,
      content: Object.fromEntries(
        selected.map((c) => [c.soc, getCareerContent(c.soc, c.family)]),
      ),
      opportunities: allOpportunities,
      sources: data.sources as Record<string, { name?: string; url?: string }>,
    });
    const url = URL.createObjectURL(
      new Blob([body], { type: "text/html;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "my-avenir-plan.html";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast("Plan downloaded. Open it in a browser to share or print.");
  };
  const noPlan = <NoPlan completed={prefs.completed} onTalk={() => start()} />;
  return (
    <>
      <a
        href="#main"
        className="skip"
        onClick={(e) => {
          e.preventDefault();
          mainRef.current?.focus();
        }}
      >
        Skip to content
      </a>
      <header className="site-head" onClick={backToTop}>
        <a className="wordmark" href={address("discover")}>
          Avenir
        </a>
        <nav aria-label="Main navigation">
          {menu.map((item) => (
            <a
              key={item.page}
              href={address(item.page)}
              aria-current={
                page === item.page
                  ? "page"
                  : item.section.includes(page)
                    ? "true"
                    : undefined
              }
            >
              {pageNames[item.page]}
            </a>
          ))}
        </nav>
      </header>
      <main id="main" ref={mainRef} tabIndex={-1}>
        {primary && planPages.includes(page) && (
          <nav className="sub-nav" aria-label="Plan navigation">
            {planPages
              .filter((id) => id !== "matches" || prefs.completed)
              .map((id) => (
                <a
                  key={id}
                  href={address(id)}
                  aria-current={page === id ? "page" : undefined}
                >
                  {pageNames[id]}
                </a>
              ))}
          </nav>
        )}
        {primary && isExample && planPages.includes(page) && (
          <GuidedExample
            page={page}
            go={go}
            onLeave={leaveExample}
            restoresPlan={hasStash}
          />
        )}
        {loadError ? (
          <div className="padded" role="alert">
            <Notice title="The figures did not load" text={loadError}>
              <button className="act" onClick={() => setReload((r) => r + 1)}>
                Try again
              </button>
            </Notice>
          </div>
        ) : !data ? (
          <p className="padded wait" role="status">
            Loading the figures…
          </p>
        ) : (
          <>
            {page === "discover" && (
              <Compare
                careers={careers}
                pair={prefs.compare ?? examplePair}
                onPair={(compare) => update({ compare })}
                onPlan={(career) => useCareer(career, "overview")}
              >
                <WaysIn
                  savedPlan={primary?.title}
                  isExample={isExample}
                  onConversation={start}
                  onAmira={startAmira}
                  amiraBusy={amiraBusy}
                  amiraError={amiraError}
                  nation={prefs.nation}
                  location={prefs.location}
                  onPlace={update}
                />
              </Compare>
            )}
            {(page === "computer-science" || page === "finance") && (
              <LatePage>
                <SubjectPage
                  key={page}
                  subject={page}
                  view={detail}
                  careers={careers}
                  tags={prefs.discovery?.tags ?? tagsFromAnswers(prefs.answers)}
                  nation={prefs.nation}
                  onPlan={(career, weights) =>
                    useCareer(career, "overview", weights)
                  }
                />
              </LatePage>
            )}
            {page === "conversation" && (
              <Discovery
                mode={own.discovery?.mode ?? "explore"}
                careers={careers}
                draft={{
                  answers: own.discovery?.answers ?? {},
                  step: own.discovery?.step ?? 0,
                }}
                onDraft={(draft) =>
                  update({
                    discovery: {
                      ...own.discovery,
                      mode: own.discovery?.mode ?? "explore",
                      ...draft,
                    },
                  })
                }
                onComplete={completeDiscovery}
                onBack={() => go("discover")}
              />
            )}
            {page === "quiz" && (
              <QuizPage prefs={own} update={update} finish={finish} />
            )}
            {page === "jobs" && (
              <Jobs
                soc={detail}
                pair={prefs.compare ?? examplePair}
                onPair={(compare) => update({ compare })}
                onPlan={(career) => useCareer(career, "overview")}
                onExplore={exploreCareer}
                saved={prefs.saved}
                onToggleSave={(id) =>
                  update({
                    saved: prefs.saved.includes(id)
                      ? prefs.saved.filter((savedId) => savedId !== id)
                      : [...prefs.saved, id],
                  })
                }
              />
            )}
            {page === "matches" &&
              (prefs.completed ? (
                <Matches
                  prefs={prefs}
                  matches={matches}
                  selected={selected}
                  ranking={ranking}
                  error={matchError}
                  onRetry={() => setRankAgain((n) => n + 1)}
                  choose={choose}
                  update={update}
                  go={go}
                />
              ) : (
                <NoMatches onTalk={() => start()} />
              ))}
            {page === "overview" &&
              (primary ? (
                <MyPlan
                  careers={selected}
                  prefs={prefs}
                  update={update}
                  onExport={exportPlan}
                  isExample={isExample}
                  onReset={isExample ? leaveExample : resetPlan}
                />
              ) : (
                noPlan
              ))}
            {page === "path" &&
              (primary ? (
                <Pathway
                  career={primary}
                  allowedSocs={
                    !prefs.completed && directPlanSocs.includes(primary.soc)
                      ? directPlanSocs
                      : undefined
                  }
                  nation={prefs.nation}
                  routeType={resolvePlanRoute(
                    getCareerContent(primary.soc, primary.family),
                    prefs.routes[primary.soc],
                  )}
                  onRouteChange={(routeType) =>
                    update({
                      routes: { ...prefs.routes, [primary.soc]: routeType },
                    })
                  }
                  onExport={exportPlan}
                />
              ) : (
                noPlan
              ))}
            {page === "opportunities" &&
              (primary ? (
                <Opportunities
                  careers={selected}
                  prefs={prefs}
                  update={update}
                  notify={setToast}
                />
              ) : (
                noPlan
              ))}
            {page === "guides" && careers.length > 0 && (
              <LatePage>
                <Guides
                  careers={[
                    ...selected,
                    ...careers.filter(
                      ({ soc }) => !prefs.selected.includes(soc),
                    ),
                  ]}
                  chosen={detail}
                />
              </LatePage>
            )}
            {page === "evidence" && (
              <LatePage>
                <Evidence
                  data={data}
                  selected={
                    selected.length
                      ? selected
                      : careers.filter((c) =>
                          ["2134", "2121", "2451"].includes(c.soc),
                        )
                  }
                />
              </LatePage>
            )}
            {page === "blackrock" && (
              <LatePage>
                <EmployerPulse careers={careers} />
              </LatePage>
            )}
          </>
        )}
      </main>
      <footer className="site-foot">
        <p>
          Avenir compares UK careers using public figures. Your choices stay in
          this browser. <a href={address("evidence")}>See the evidence</a>
        </p>
      </footer>
      <div role="status" className="toast">
        {toast}
      </div>
    </>
  );
}
