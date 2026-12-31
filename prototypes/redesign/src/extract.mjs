// Turns the app's own catalogue, careers and guides into the one data file the three previews share.
// Start the app first (node scripts/run-app.mjs --production), then: node prototypes/redesign/src/extract.mjs
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../../", import.meta.url);
const web = new URL("apps/web/", root);
const { build } = createRequire(new URL("package.json", web))("esbuild");
const api = async (path) =>
  (await (await fetch(`http://127.0.0.1:4175/api/${path}`)).json()).data;

const load = async (file) => {
  const out = await build({
    entryPoints: [new URL(`src/${file}`, web).pathname],
    bundle: true,
    format: "esm",
    write: false,
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(out.outputFiles[0].text).toString("base64")
  );
};
const { getCareerContent } = await load("content.ts");
const { careerEvidence } = await load("careerEvidence.ts");
const { occupationDemand } = await load("occupationDemand.ts");
const { questions } = await load("quiz.ts");
const { affinity } = JSON.parse(readFileSync(new URL("snapshots/ml/fit.json", root)));

const catalogue = await api("catalogue");
const featured = new Set((await api("bootstrap")).careers.map((c) => c.soc));
const usable = (m) =>
  !m || m.status === "pending" || m.flags.includes("suppressed") ? null : m.value;

const jobs = [];
for (let i = 0; i < catalogue.length; i += 12) {
  const batch = catalogue.slice(i, i + 12).map((c) => api(`careers/${c.soc}`));
  for (const c of await Promise.all(batch)) {
    const m = c.metrics;
    const pay = usable(m.pay_median);
    const wider = (key) => (m[key]?.flags.includes("imputed_parent") ? 1 : 0);
    const job = {
      id: c.soc,
      name: c.title,
      pay,
      low: pay === null ? null : m.pay_median.low,
      high: pay === null ? null : m.pay_median.high,
      jobs: usable(m.jobs) === null ? null : Math.round(m.jobs.value * 1000),
      trend: usable(m.demand_trend),
      ai: usable(m.exposure) === null ? null : Math.round(m.exposure.value * 100),
      need: occupationDemand[c.soc] ?? null,
      // Figures borrowed from the wider occupation group are marked wherever they are shown.
      widePay: wider("pay_median"),
      wideTrend: wider("demand_trend"),
      past: c.history
        .filter((p) => typeof p.pay_median_real === "number")
        .map((p) => [p.year, Math.round(p.pay_median_real)]),
    };
    if (featured.has(c.soc)) {
      const guide = getCareerContent(c.soc, c.family);
      const evidence = careerEvidence[c.soc];
      Object.assign(job, {
        // Some summaries only say "Explore ..."; the guide's first sentence says what the work is.
        about: /^Explore /.test(c.summary)
          ? guide.intro.split(/(?<=\.) /)[0]
          : c.summary,
        intro: guide.intro,
        days: guide.dayToDay,
        degree: guide.broadDegree,
        skills: guide.hardSkills,
        steps: guide.firstSteps,
        courses: guide.universities.map((u) => [u.name, u.course, u.url]),
        tries: guide.opportunities.map((o) => [o.title, o.description, o.url]),
        start: evidence?.salary
          ? [evidence.salary.low, evidence.salary.high, evidence.salary.source.url]
          : null,
        near: c.hedges.map((h) => h.soc2020),
        fit: Object.fromEntries(
          Object.entries(affinity).map(([tag, by]) => [tag, by[c.soc] ?? 0]),
        ),
      });
    }
    jobs.push(job);
  }
}
writeFileSync(
  new URL("data.json", import.meta.url),
  `{"quiz":${JSON.stringify(questions)},\n"jobs":[\n${jobs.map((j) => JSON.stringify(j)).join(",\n")}\n]}\n`,
);
console.log(jobs.length, "jobs,", featured.size, "with a full guide");
