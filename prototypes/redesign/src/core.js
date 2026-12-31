// Shared by the three previews: figures, saved choices, search and links. No layout in here.
const jobs = DATA.jobs;
const job = Object.fromEntries(jobs.map((j) => [j.id, j]));
const guided = jobs.filter((j) => j.intro);
const paid = jobs
  .filter((j) => j.pay !== null)
  .sort((a, b) => a.pay - b.pay);

const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const lower = (name) =>
  /^(IT|CAD|HR|NHS)\b/.test(name)
    ? name
    : name[0].toLowerCase() + name.slice(1);
const an = (name) => (/^([aeio]|HR\b|NHS\b)/i.test(name) ? "an" : "a");

// "a software developer", but "care workers and home carers" as it is.
const plural = (name) => /[^s]s\b/.test(name.split(/ and | in |,| or /)[0]) || /[^s]s$/.test(name);
const one = (name) => (plural(name) ? "" : an(name) + " ") + lower(name);

const none = "Not published";
const gbp = (n) => (n === null ? none : "£" + n.toLocaleString("en-GB"));
const gbpK = (n) => (n ? "£" + Math.round(n / 1000) + "k" : "£0");
const count = (n) => (n === null ? none : n.toLocaleString("en-GB"));
const pct = (n) =>
  n === null
    ? none
    : (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n * 100).toFixed(1) + "%";
const outOf = (n) => (n === null ? none : n + " out of 100");

const url = {
  ashe: "https://www.ons.gov.uk/employmentandlabourmarket/peopleinwork/earningsandworkinghours/datasets/occupation4digitsoc2010ashetable14",
  ilo: "https://webapps.ilo.org/static/english/intserv/working-papers/wp140/index.html",
  need: "https://explore-education-statistics.service.gov.uk/find-statistics/occupations-in-demand/2025",
};
const link = (href, text) =>
  `<a href="${esc(href)}" target="_blank" rel="noreferrer">${esc(text)}</a>`;
const wider = " Estimated from a wider group of jobs.";
// One line of source for each figure: who, when, and what to be careful about.
const source = {
  pay: (j) =>
    `${link(url.ashe, "ONS")}, 2025, provisional. Middle pay for full-time employees, not starting pay.${j?.widePay ? wider : ""}`,
  jobs: () =>
    `${link(url.ashe, "ONS")}, 2025, provisional. Full-time employees, not vacancies. ONS calls these counts indicative.`,
  trend: (j) =>
    `${link(url.ashe, "ONS")}, 2022 to 2025, provisional. Yearly change compared with the typical job. History, not a forecast.${j?.wideTrend ? wider : ""}`,
  ai: () =>
    `${link(url.ilo, "ILO Working Paper 140")}, 2025, estimate. How much of the work AI tools could touch, not the chance of losing the job.`,
  past: () =>
    `${link(url.ashe, "ONS")}, 2007 to 2025, in 2024/25 prices. Dashed years are estimates from older job codes.`,
  need: () => `${link(url.need, "Skills England")}, 2025.`,
  start: (j) =>
    `${link(j.start[2], "National Careers Service")}. A yearly guide from starter to experienced.`,
};

// Choices stay in this browser. The page still works when storage is blocked.
const saved = { picks: ["2134", "2422"], answers: {}, plan: null, done: [] };
const storeKey = "avenir-preview";
try {
  Object.assign(saved, JSON.parse(localStorage.getItem(storeKey)) ?? {});
  saved.picks = saved.picks.filter((id) => job[id]);
  if (!job[saved.plan]?.intro) saved.plan = null;
} catch {
  /* Start with the example choices. */
}
const save = () => {
  try {
    localStorage.setItem(storeKey, JSON.stringify(saved));
  } catch {
    /* Keep the choices for this visit only. */
  }
};

// Interests only: the average of the app's own interest scores for each guided job.
const interests = () => [
  ...new Set(
    DATA.quiz.flatMap((q) => q.options[saved.answers[q.id]]?.tags ?? []),
  ),
];
const matches = () => {
  const tags = interests();
  const fit = (j) =>
    tags.length
      ? Math.round(
          (100 * tags.reduce((n, t) => n + j.fit[t], 0)) / tags.length,
        )
      : 0;
  return guided
    .map((j) => ({ job: j, fit: fit(j) }))
    .sort((a, b) => b.fit - a.fit);
};

const search = (text) => {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const place = (j) => j.name.toLowerCase().indexOf(words[0]);
  return jobs
    .filter((j) => words.every((w) => j.name.toLowerCase().includes(w)))
    .sort((a, b) => !!b.intro - !!a.intro || place(a) - place(b));
};

// Fills <span class="finder" data-label="..."> with a search box and a list of jobs.
let finders = 0;
const finder = (el, pick) => {
  const id = "find" + finders++;
  const label = esc(el.dataset.label);
  el.innerHTML = `<input id="${id}" role="combobox" aria-expanded="false" aria-controls="${id}l" aria-autocomplete="list" autocomplete="off" spellcheck="false" aria-label="${label}" placeholder="${label}"><ul id="${id}l" role="listbox" aria-label="Jobs" hidden></ul>`;
  const [input, list] = el.children;
  let at = -1;
  const close = () => {
    list.hidden = true;
    at = -1;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  };
  const show = () => {
    const found = input.value.trim() ? search(input.value) : guided;
    list.innerHTML =
      found
        .slice(0, 40)
        .map(
          (j, i) =>
            `<li role="option" id="${id}-${i}" data-id="${j.id}"><span>${esc(j.name)}</span> <span>${gbp(j.pay)}</span></li>`,
        )
        .join("") ||
      `<li class="nothing">No job matches that. Try a shorter word.</li>`;
    list.hidden = false;
    at = -1;
    input.setAttribute("aria-expanded", "true");
  };
  const choose = (li) => {
    if (!li?.dataset.id) return;
    input.value = "";
    close();
    pick(li.dataset.id);
  };
  input.addEventListener("focus", show);
  input.addEventListener("input", show);
  input.addEventListener("blur", close);
  input.addEventListener("keydown", (e) => {
    const items = $$("[data-id]", list);
    if (e.key === "Escape") close();
    if (e.key === "Enter") choose(items[Math.max(at, 0)]);
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    if (list.hidden) show();
    const next = at + (e.key === "ArrowDown" ? 1 : -1);
    at = Math.max(0, Math.min(items.length - 1, next));
    items.forEach((li, i) => li.setAttribute("aria-selected", i === at));
    items[at]?.scrollIntoView({ block: "nearest" });
    input.setAttribute("aria-activedescendant", `${id}-${at}`);
  });
  list.addEventListener("mousedown", (e) => {
    e.preventDefault();
    choose(e.target.closest("li"));
  });
};

// Pay since 2007, drawn at its real size so the labels never shrink. One line per job.
const payLine = (el, list) => {
  const draw = () => {
    const W = el.clientWidth;
    const H = el.clientHeight;
    const known = list.filter((j) => j.past.length);
    if (!W || !known.length) return;
    const most = Math.max(...known.flatMap((j) => j.past.map((p) => p[1])));
    const top = Math.ceil(most / 10000) * 10000;
    const x = (year) => 44 + ((year - 2007) / 18) * (W - 60);
    const y = (pay) => H - 30 - (pay / top) * (H - 56);
    const path = (points) =>
      "M" + points.map((p) => `${x(p[0])} ${y(p[1])}`).join("L");
    const step = top > 60000 ? 20000 : 10000;
    let svg = "";
    for (let v = 0; v <= top; v += step)
      svg += `<path class="grid" d="M44 ${y(v)}H${W - 16}"/><text x="0" y="${y(v) + 5}">${gbpK(v)}</text>`;
    for (const [year, anchor] of [
      [2007, "start"],
      [2016, "middle"],
      [2025, "end"],
    ])
      svg += `<text x="${x(year)}" y="${H - 6}" text-anchor="${anchor}">${year}</text>`;
    list.forEach((j, i) => {
      if (!j.past.length) return;
      const before = j.past.filter((p) => p[0] <= 2021);
      const after = j.past.filter((p) => p[0] >= 2021);
      const last = j.past.at(-1);
      if (before.length) svg += `<path class="line l${i} old" d="${path(before)}"/>`;
      if (after.length) svg += `<path class="line l${i}" d="${path(after)}"/>`;
      svg += `<circle class="end l${i}" cx="${x(last[0])}" cy="${y(last[1])}" r="6"/>`;
    });
    const said = known.map((j) => {
      const [first, last] = [j.past[0], j.past.at(-1)];
      return `${j.name}: ${gbp(first[1])} in ${first[0]}, ${gbp(last[1])} in ${last[0]}`;
    });
    el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${esc(said.join(". "))}">${svg}</svg>`;
  };
  new ResizeObserver(draw).observe(el);
};

// Pages are plain hashes such as #job-2134, so Back works and a page can be linked.
const start = (render) => {
  const show = (moved) => {
    const [name, ...ids] = (location.hash.slice(1) || "home").split("-");
    render(name, ...ids);
    $$("[data-nav]").forEach((a) =>
      a.dataset.nav.split(" ").includes(name)
        ? a.setAttribute("aria-current", "page")
        : a.removeAttribute("aria-current"),
    );
    if (!moved) return;
    scrollTo(0, 0);
    $("main").focus({ preventScroll: true });
  };
  addEventListener("hashchange", () => show(true));
  show(false);
};
