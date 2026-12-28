import { useRef, useState } from "react";
import { address } from "./routes";
import { Notice } from "./ui";
import { useCatalogue } from "./useCatalogue";
import type { Pair } from "./comparePair";
import type { JobOrder } from "./jobList";
import type { Career } from "./types";
import JobList from "./JobList";
import JobPage from "./JobPage";
import "./jobs.css";

export type ListView = { text: string; order: JobOrder; topic: number };

/** The list of all jobs and the page of one job. The list keeps its view while a job is open. */
export default function Jobs({
  soc,
  pair,
  onPair,
  onPlan,
  onExplore,
  saved,
  onToggleSave,
}: {
  soc: string | null;
  pair: Pair;
  onPair: (pair: Pair) => void;
  onPlan: (career: Career) => void;
  onExplore: (career: Career) => void;
  saved: string[];
  onToggleSave: (id: string) => void;
}) {
  const { jobs, error, retry } = useCatalogue();
  const [view, setView] = useState<ListView>({
    text: "",
    order: "figure",
    topic: 0,
  });
  const lastOpened = useRef<string | null>(null);
  if (soc) lastOpened.current = soc;

  if (error)
    return (
      <div className="padded" role="alert">
        <Notice title="The jobs did not load" text={error}>
          <button className="act" onClick={retry}>
            Try again
          </button>
        </Notice>
      </div>
    );
  if (!jobs)
    return (
      <p className="padded wait" role="status">
        Loading the jobs…
      </p>
    );
  if (!soc)
    return (
      <JobList
        jobs={jobs}
        pair={pair}
        onPair={onPair}
        view={view}
        onView={(change) => setView((now) => ({ ...now, ...change }))}
        returnTo={lastOpened.current}
      />
    );
  const job = jobs.find((item) => item.soc === soc);
  if (!job)
    return (
      <div className="padded">
        <Notice
          title="No such job"
          text={`Avenir has no job with the code “${soc.slice(0, 20)}”.`}
        >
          <a className="act" href={address("jobs")}>
            See all jobs
          </a>
        </Notice>
      </div>
    );
  return (
    <JobPage
      key={soc}
      job={job}
      jobs={jobs}
      pair={pair}
      onPair={onPair}
      topic={view.topic}
      onTopic={(topic) => setView((now) => ({ ...now, topic }))}
      onPlan={onPlan}
      onExplore={onExplore}
      saved={saved}
      onToggleSave={onToggleSave}
    />
  );
}
