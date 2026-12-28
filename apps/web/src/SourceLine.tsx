import type { Measure } from "./jobFigures";
import { metricLabel } from "./metricLabel";
import type { Metric } from "./types";

const ashe =
  "https://www.ons.gov.uk/employmentandlabourmarket/peopleinwork/earningsandworkinghours/datasets/occupation4digitsoc2010ashetable14";
const ilo =
  "https://webapps.ilo.org/static/english/intserv/working-papers/wp140/index.html";

const about: Record<Measure, { url: string; meaning: string }> = {
  pay: {
    url: ashe,
    meaning: "Middle pay for full-time employees, not starting pay.",
  },
  jobs: { url: ashe, meaning: "Full-time employees, not vacancies." },
  trend: {
    url: ashe,
    meaning:
      "Yearly change compared with the typical job. History, not a forecast.",
  },
  exposure: {
    url: ilo,
    meaning:
      "How much of the work AI tools could touch, not the chance of losing the job.",
  },
};

/** Who published a figure, for which year, how firm it is, and what it does not mean. */
export default function SourceLine({
  measure,
  metric,
}: {
  measure: Measure;
  metric: Metric;
}) {
  const { url, meaning } = about[measure];
  const { source, period, estimation, unavailableReason } = metricLabel(metric);
  return (
    <p className="src">
      <a href={url} target="_blank" rel="noreferrer">
        {source}
      </a>
      , {[period, ...estimation].join(", ")}. {unavailableReason} {meaning}
    </p>
  );
}
