const field = $(".field");
const canvas = $("canvas");
const ctx = canvas.getContext("2d");
const main = $("main");
const tip = $(".tip");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const tone = {};
for (const name of ["ground", "dot", "one", "two", "three", "ink"])
  tone[name] = getComputedStyle(document.body).getPropertyValue("--" + name);

const views = {
  pay: {
    title: "What 409 UK jobs pay",
    text: "Each circle is a job. A bigger circle means more people do it. Choose one to open it.",
    from: 18000,
    to: 104000,
    ticks: [20000, 40000, 60000, 80000, 100000],
    tick: gbpK,
    say: (j) => gbp(j.pay) + " a year",
    axis: "Middle yearly pay, full-time. ONS 2025, provisional. Circles sit close to their figure.",
  },
  trend: {
    title: "Which UK jobs are growing",
    text: "Jobs on the right grew faster than the typical job from 2022 to 2025. Jobs on the left grew more slowly or shrank.",
    from: -0.28,
    to: 0.3,
    ticks: [-0.2, -0.1, 0, 0.1, 0.2],
    tick: (n) => (n ? (n > 0 ? "+" : "−") + Math.abs(n * 100) + "%" : "Typical"),
    say: (j) => pct(j.trend) + " a year against the typical job",
    axis: "Yearly change compared with the typical job. ONS 2022 to 2025, provisional.",
  },
  ai: {
    title: "Which work AI could touch",
    text: "Jobs on the right have more tasks that AI tools could take part in. It is not the chance of losing the job.",
    from: 2,
    to: 82,
    ticks: [10, 30, 50, 70],
    tick: String,
    say: (j) => outOf(j.ai),
    axis: "AI exposure out of 100. ILO 2025, estimate.",
  },
};
let by = "pay";
let marked = []; // jobs picked out in colour, in order
let near = []; // related jobs, outlined
let glow = null; // quiz: how well each guided job fits so far
let hover = null;
let dots = [];
let W, H, floor;

// The lowest free height for a circle at this place.
const rest = (placed, x, r) => {
  const close = placed.filter((p) => Math.abs(p.x - x) < p.r + r + 1.5);
  const heights = [r];
  for (const p of close) {
    const up = Math.sqrt((p.r + r + 1.6) ** 2 - (p.x - x) ** 2);
    heights.push(p.y + up, p.y - up);
  }
  const free = (y) =>
    y >= r && close.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 >= (p.r + r + 1.5) ** 2);
  return heights.filter(free).sort((a, b) => a - b)[0];
};
// A small step aside keeps the pile full. The axis note says so.
const nudges = [0, 4, -4, 8, -8, 12, -12];

// Circles rest on the axis and pile up. Large ones go down first, so names stay readable.
const pile = (scale, view, pad) => {
  const placed = [];
  const x = (v) => pad + ((v - view.from) / (view.to - view.from)) * (W - 2 * pad);
  const list = jobs
    .filter((j) => j[by] !== null)
    .map((j) => ({ j, x: x(j[by]), r: Math.max(W < 600 ? 2.5 : 3.5, scale * Math.sqrt(j.jobs ?? 0)) }))
    .sort((a, b) => b.r - a.r);
  let top = 0;
  for (const d of list) {
    const exact = d.x;
    d.y = Infinity;
    for (const nudge of nudges) {
      const at = exact + (W < 600 ? nudge / 3 : nudge);
      const y = rest(placed, at, d.r);
      if (y < d.y - 2) (d.y = y), (d.x = at);
    }
    top = Math.max(top, d.y + d.r);
    placed.push(d);
  }
  return { list, top, x };
};

const plans = {};
const plan = () => {
  const box = $(".intro").getBoundingClientRect();
  const key = [by, W, H, box.width].join();
  if (plans[key]) return plans[key];
  const view = views[by];
  const pad = W < 600 ? 18 : 44;
  const room = floor - (W < 600 ? 14 : 150);
  // On the front page the words sit over the chart, so the pile stays below them.
  const words = W >= 600 && box.width ? { x: box.left - 24, y: floor - box.bottom - 24 } : null;
  const fits = (t) =>
    t.top <= room && (!words || t.list.every((d) => d.x + d.r < words.x || d.y + d.r < words.y));
  let low = 0.005;
  let high = 0.3;
  let best;
  for (let i = 0; i < 9; i++) {
    const mid = (low + high) / 2;
    const tried = pile(mid, view, pad);
    if (fits(tried)) (low = mid), (best = tried);
    else high = mid;
  }
  return (plans[key] = best ?? pile(low, view, pad));
};

// Short names for the largest circles. The full official name shows on hover and on the job page.
const short = {
  2237: "Nurses, other",
  1121: "Factory managers",
  4159: "Admin, other",
  3556: "Sales managers",
  1131: "Finance managers",
  2134: "Software developer",
  6135: "Care workers",
  1150: "Shop managers",
  2314: "Primary teachers",
  2440: "Project managers",
  6131: "Nursing assistants",
  7111: "Shop assistants",
  2431: "Business analysts",
  5223: "Metal fitters",
  1132: "Marketing directors",
  2311: "University teachers",
  8211: "Lorry drivers",
  2422: "Finance analyst",
  4122: "Book- keepers",
  1111: "Chief executives",
  2212: "Specialist doctors",
};
const label = (d) => {
  if (d.r < 22) return;
  const words = (short[d.j.id] ?? d.j.name.replace(/ n\.e\.c\.|,.*/g, "")).split(" ");
  ctx.font = "560 13px Figtree, sans-serif";
  const lines = [];
  for (const w of words) {
    const joined = lines.length ? lines.at(-1) + " " + w : w;
    if (lines.length && ctx.measureText(joined).width < d.r * 1.55) lines[lines.length - 1] = joined;
    else lines.push(w);
  }
  if (lines.length * 14 > d.r * 1.5) return;
  if (lines.some((l) => ctx.measureText(l).width > d.r * 1.85)) return;
  ctx.fillStyle = tone.ink;
  lines.forEach((l, i) => ctx.fillText(l, d.px, d.py + (i - (lines.length - 1) / 2) * 14));
};

const circle = (d, fill, r = d.r) => {
  ctx.beginPath();
  ctx.arc(d.px, d.py, r, 0, 7);
  ctx.fillStyle = fill;
  ctx.fill();
};

const paint = () => {
  const view = views[by];
  const { x } = plan();
  tags = [];
  ctx.clearRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const quiet = marked.length || glow;
  for (const d of dots) {
    if (d.gone) continue;
    ctx.globalAlpha = quiet ? 0.42 : 1;
    circle(d, tone.dot);
    if (!quiet) label(d);
  }
  ctx.globalAlpha = 1;
  if (glow)
    for (const { job: j, fit } of [...glow].reverse()) {
      const d = dots.find((k) => k.j === j && !k.gone);
      if (!d) continue;
      const lead = glow.slice(0, 3).some((g) => g.job === j) && fit;
      ctx.globalAlpha = lead ? 1 : 0.35 + (0.65 * fit) / 100;
      circle(d, lead ? tone.one : tone.dot, Math.max(d.r, 9));
      ctx.globalAlpha = 1;
      if (lead) name(d, j.name);
      else label(d);
    }
  for (const id of near) {
    const d = dots.find((k) => k.j.id === id && !k.gone);
    if (!d) continue;
    circle(d, tone.dot, Math.max(d.r, 7));
    label(d);
  }
  // Axis
  ctx.strokeStyle = "#ffffff90";
  ctx.beginPath();
  ctx.moveTo(0, floor + 0.5);
  ctx.lineTo(W, floor + 0.5);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "500 15px Figtree, sans-serif";
  for (const t of view.ticks) ctx.fillText(view.tick(t), x(t), floor + 20);
  ctx.font = "400 14px Figtree, sans-serif";
  ctx.textAlign = "left";
  const note = W < 600 ? view.axis.split(/(?<=\.) /) : [view.axis];
  note.forEach((line, i) => ctx.fillText(line, W < 600 ? 16 : 28, floor + 46 + i * 18));
  ctx.textAlign = "center";
  marked.forEach((j, i) => {
    const d = dots.find((k) => k.j === j && !k.gone);
    if (!d) return;
    const fill = [tone.one, tone.two, tone.three][i];
    if (by === "pay" && j.low && j.high) {
      ctx.fillStyle = fill;
      ctx.fillRect(x(j.low), floor - 3 - i * 7, x(j.high) - x(j.low), 5);
    }
    circle(d, fill, Math.max(d.r, 10));
  });
  marked.forEach((j) => {
    const d = dots.find((k) => k.j === j && !k.gone);
    if (d) name(d, j.name);
  });
  if (hover && !hover.gone) {
    ctx.beginPath();
    ctx.arc(hover.px, hover.py, Math.max(hover.r, 6) + 2, 0, 7);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#fff";
    ctx.stroke();
    ctx.lineWidth = 1;
  }
};

// A picked-out circle carries its name above it, on its own ground so it reads over the pile.
let tags = [];
const name = (d, text) => {
  const small = W < 600;
  ctx.font = `640 ${small ? 13 : 16}px Figtree, sans-serif`;
  const w = ctx.measureText(text).width + (small ? 12 : 20);
  const h = small ? 22 : 30;
  const cx = Math.min(Math.max(d.px, w / 2 + 6), W - w / 2 - 6);
  let cy = d.py - Math.max(d.r, 10) - (small ? 14 : 20);
  while (tags.some((t) => Math.abs(t.cx - cx) < (t.w + w) / 2 + 4 && Math.abs(t.cy - cy) < h + 3)) cy -= 4;
  tags.push({ cx, cy, w });
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(d.px, d.py - Math.max(d.r, 10));
  ctx.lineTo(d.px, cy);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - h / 2, w, h, small ? 6 : 8);
  ctx.fill();
  ctx.fillStyle = tone.ink;
  ctx.fillText(text, cx, cy + 1);
};

let run = 0;
const settle = (jump) => {
  const { list } = plan();
  const old = new Map(dots.map((d) => [d.j, d]));
  const now = jobs.map((j) => {
    const to = list.find((d) => d.j === j);
    const was = old.get(j);
    if (!to) return { j, gone: true };
    const goal = { x: to.x, y: floor - to.y, r: to.r };
    const from = !was || was.gone ? { x: goal.x, y: goal.y, r: 0 } : { x: was.px, y: was.py, r: was.r };
    return { j, goal, from, px: goal.x, py: goal.y, r: goal.r };
  });
  dots = now;
  const mine = ++run;
  if (jump || calm) return paint();
  const began = performance.now();
  const step = (t) => {
    if (mine !== run) return;
    const p = Math.min(1, Math.max(0, (t - began) / 650));
    const e = 1 - (1 - p) ** 3;
    for (const d of dots) {
      if (d.gone) continue;
      d.px = d.from.x + (d.goal.x - d.from.x) * e;
      d.py = d.from.y + (d.goal.y - d.from.y) * e;
      d.r = d.from.r + (d.goal.r - d.from.r) * e;
    }
    paint();
    if (p < 1) requestAnimationFrame(step);
  };
  step(began);
};

const measure = () => {
  if (!canvas.clientWidth || (canvas.clientWidth === W && canvas.clientHeight === H)) return;
  const first = !W;
  W = canvas.clientWidth;
  H = canvas.clientHeight;
  floor = H - (W < 600 ? 104 : 68);
  const ratio = devicePixelRatio || 1;
  canvas.width = W * ratio;
  canvas.height = H * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  settle(first);
};
new ResizeObserver(measure).observe(canvas);
document.fonts.ready.then(() => W && paint());

const arrange = (to) => {
  by = to;
  const view = views[by];
  $(".intro h1").textContent = view.title;
  $(".intro p").textContent = view.text;
  canvas.setAttribute("aria-label", `${view.title}. ${view.axis} Every figure is also in the list of jobs.`);
  $$("[data-by]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.by === by));
  if (W) settle();
};

const under = (e) => {
  const box = canvas.getBoundingClientRect();
  const x = e.clientX - box.left;
  const y = e.clientY - box.top;
  let best = null;
  let least = 14;
  for (const d of dots) {
    if (d.gone) continue;
    const away = Math.hypot(d.px - x, d.py - y) - d.r;
    if (away < least) (least = away), (best = d);
  }
  return best;
};
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch") return;
  const d = under(e);
  if (d === hover) return;
  hover = d;
  canvas.style.cursor = d ? "pointer" : "";
  tip.hidden = !d;
  if (d) {
    tip.innerHTML = `<b>${esc(d.j.name)}</b>${views[by].say(d.j)}`;
    tip.style.left = Math.max(8, Math.min(W - 268, d.px - 60)) + "px";
    tip.style.top = canvas.offsetTop + Math.max(8, d.py - d.r - 64) + "px";
  }
  paint();
});
canvas.addEventListener("pointerleave", () => {
  hover = null;
  tip.hidden = true;
  if (W) paint();
});
canvas.addEventListener("click", (e) => {
  const d = under(e);
  if (d) location.hash = "job-" + d.j.id;
});

const facts = (j) => `
  <dl class="facts">
    <div><dt>People in this job<button class="show" data-by="pay">See it by pay</button></dt><dd>${count(j.jobs)}</dd><p class="src">${source.jobs()}</p></div>
    <div><dt>Growth each year<button class="show" data-by="trend">See it by growth</button></dt><dd>${pct(j.trend)}</dd><p class="src">${source.trend(j)}</p></div>
    <div><dt>AI exposure<button class="show" data-by="ai">See it by AI exposure</button></dt><dd>${j.ai === null ? none : j.ai + " / 100"}</dd><p class="src">${source.ai()}</p></div>
    ${j.need ? `<div><dt>Demand for workers</dt><dd>${j.need}</dd><p class="src">${source.need()}</p></div>` : ""}
  </dl>`;
const list = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;

const pages = {
  job(id) {
    const j = job[id];
    marked = [j];
    near = j.near ?? [];
    main.innerHTML = `
      <h1>${esc(j.name)}</h1>
      ${j.about ? `<p>${esc(j.about)}</p>` : ""}
      <p class="big">${j.pay === null ? "Pay not published" : gbp(j.pay)}</p>
      ${j.low && j.high ? `<p>Half of the people in this job earn between ${gbp(j.low)} and ${gbp(j.high)}.</p>` : ""}
      <p class="src">${source.pay(j)}</p>
      <div class="acts">
        ${j.intro ? `<button class="act main" data-plan="${j.id}">Plan this career</button>` : ""}
        <button class="act ${j.intro ? "" : "main"}" data-pick="${j.id}">Compare this job</button>
      </div>
      ${facts(j)}
      <h2>Pay since 2007</h2>
      ${j.past.length ? `<div class="line-box"></div><p class="src">${source.past()}</p>` : `<p>No pay history is published for this job.</p>`}
      ${
        j.intro
          ? `<h2>What you would do</h2>${list(j.days)}
             <h2>Skills to practise</h2>${list(j.skills)}
             ${j.start ? `<h2>Starting pay</h2><p>${gbp(j.start[0])} for starters, up to ${gbp(j.start[1])} with experience.</p><p class="src">${source.start(j)}</p>` : ""}
             <h2>Courses to look at</h2><p>${esc(j.degree)}.</p>
             <ul class="links">${j.courses.map(([a, b, c]) => `<li>${link(c, b)}<br>${esc(a)}</li>`).join("")}</ul>
             <h2>Close to this job</h2>
             <ul class="links">${j.near.map((n) => `<li><a href="#job-${n}">${esc(job[n].name)}</a><br>${gbp(job[n].pay)}</li>`).join("")}</ul>`
          : `<h2>Study routes</h2><p>Avenir has study guides for ${guided.length} jobs. This one has figures only.</p>`
      }`;
    if (j.past.length) payLine($(".line-box"), [j]);
  },

  compare() {
    const picks = saved.picks.map((id) => job[id]);
    marked = picks;
    const row = (title, view, show, note) => `
      <tr><th scope="row">${title}${view ? `<button class="show" data-by="${view}">Show on chart</button>` : ""}</th>${picks.map((j) => `<td>${show(j)}</td>`).join("")}</tr>
      <tr class="notes"><td colspan="${picks.length + 1}" class="src" style="text-align:left;font-size:14px;font-weight:400;padding:0 0 14px">${note}</td></tr>`;
    main.innerHTML = `
      <h1>Compare jobs</h1>
      ${
        picks.length < 3
          ? `<span class="finder" data-label="Add a job"></span>`
          : `<p>Three jobs is the most you can compare. Remove one to add another.</p>`
      }
      ${
        picks.length
          ? `<table class="rows versus">
        <thead><tr><th></th>${picks.map((j, i) => `<th scope="col"><i class="key k${i}"></i><a href="#job-${j.id}">${esc(j.name)}</a><button class="off" data-drop="${j.id}" aria-label="Remove ${esc(j.name)}">Remove</button></th>`).join("")}</tr></thead>
        <tbody>
          ${row("Middle pay", "pay", (j) => gbp(j.pay), source.pay({ widePay: picks.some((j) => j.widePay) }))}
          ${row("People in the job", "", (j) => count(j.jobs), source.jobs())}
          ${row("Growth each year", "trend", (j) => pct(j.trend), source.trend({ wideTrend: picks.some((j) => j.wideTrend) }))}
          ${row("AI exposure", "ai", (j) => (j.ai === null ? none : j.ai + " / 100"), source.ai())}
        </tbody></table>
        <h2>Pay since 2007</h2><div class="line-box"></div><p class="src">${source.past()}</p>`
          : `<p style="margin-top:20px">Search for a job, or choose a circle on the chart and press Compare this job.</p>`
      }`;
    if (picks.length) payLine($(".line-box"), picks);
    if ($("main .finder")) finder($("main .finder"), pick);
  },

  jobs(sort = "pay") {
    if (!["name", "pay", "trend", "ai"].includes(sort)) sort = "pay";
    const sorted = [...jobs].sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name) : (b[sort] ?? -9) - (a[sort] ?? -9),
    );
    const head = (key, text) =>
      `<th scope="col" ${sort === key ? `aria-sort="${key === "name" ? "ascending" : "descending"}"` : ""}><button data-sort="${key}">${text}</button></th>`;
    main.innerHTML = `
      <h1>All ${jobs.length} jobs</h1>
      <span class="finder" data-label="Find a job"></span>
      <table class="rows">
        <thead><tr>${head("name", "Job")}${head("pay", "Pay")}${head("trend", "Growth")}${head("ai", "AI")}</tr></thead>
        <tbody>${sorted.map((j) => `<tr><th scope="row"><a href="#job-${j.id}">${esc(j.name)}</a></th><td>${j.pay === null ? "–" : gbp(j.pay)}</td><td>${j.trend === null ? "–" : pct(j.trend)}</td><td>${j.ai ?? "–"}</td></tr>`).join("")}</tbody>
      </table>
      <p class="src" style="margin-top:20px">A dash means the figure is not published. Pay: ${source.pay()}</p><p class="src">Growth: ${source.trend()}</p><p class="src">AI: ${source.ai()}</p>`;
    finder($("main .finder"), (id) => (location.hash = "job-" + id));
  },

  quiz(at) {
    const step = Math.min(DATA.quiz.length, Math.max(0, +at || 0));
    glow = matches();
    const q = DATA.quiz[step];
    if (q) {
      main.innerHTML = `
        <p>Question ${step + 1} of ${DATA.quiz.length}</p>
        <h1 style="margin-top:8px">${esc(q.title)}</h1>
        <div class="opts">${q.options.map((o, i) => `<button data-answer="${i}" aria-pressed="${saved.answers[q.id] === i}"><b>${esc(o.text)}</b>${esc(o.detail)}</button>`).join("")}</div>
        <div class="acts">${step ? `<a class="act" href="#quiz-${step - 1}">Back</a>` : ""}${saved.answers[q.id] !== undefined ? `<a class="act main" href="#quiz-${step + 1}">Next</a>` : ""}</div>
        <p class="src" style="margin-top:28px">Watch the chart as you answer. The closest three jobs turn orange. This is a way to explore, not a tested assessment.</p>`;
      $$("[data-answer]").forEach((b) =>
        b.addEventListener("click", () => {
          saved.answers[q.id] = +b.dataset.answer;
          save();
          location.hash = "quiz-" + (step + 1);
        }),
      );
      return;
    }
    if (!interests().length) return pages.quiz(0);
    main.innerHTML = `
      <h1>Three jobs close to your interests</h1>
      <p>Avenir compared your answers with ${guided.length} jobs that have a study guide.</p>
      <dl class="facts">${glow.slice(0, 3).map(({ job: j, fit }) => `<div><dt><a href="#job-${j.id}">${esc(j.name)}</a></dt><dd>${gbp(j.pay)}</dd><p class="src">${esc(j.about)} Interest score ${fit} out of 100.</p></div>`).join("")}</dl>
      <p class="src" style="margin-top:16px">${source.pay({ widePay: glow.slice(0, 3).some((g) => g.job.widePay) })}</p>
      <div class="acts"><button class="act main" data-three>Compare these three</button><button class="act" data-again>Start again</button></div>`;
    $("[data-three]").addEventListener("click", () => {
      saved.picks = glow.slice(0, 3).map((g) => g.job.id);
      save();
      location.hash = "compare";
    });
    $("[data-again]").addEventListener("click", () => {
      saved.answers = {};
      save();
      location.hash = "quiz-0";
    });
  },

  plan() {
    const j = job[saved.plan];
    if (!j) {
      main.innerHTML = `
        <h1>Your plan starts with a job</h1>
        <p>Open a job and press Plan this career. These have a full guide:</p>
        <ul class="links" style="margin-top:20px">${guided.map((g) => `<li><a href="#job-${g.id}">${esc(g.name)}</a></li>`).join("")}</ul>`;
      return;
    }
    marked = [j];
    near = j.near;
    main.innerHTML = `
      <h1>Your plan: ${esc(lower(j.name))}</h1>
      <p>${esc(j.intro)}</p>
      <h2>Do these first</h2>
      <ol class="steps">${j.steps.map((s, i) => `<li><label><input type="checkbox" data-step="${j.id}.${i}" ${saved.done.includes(`${j.id}.${i}`) ? "checked" : ""}><span>${esc(s)}</span></label></li>`).join("")}</ol>
      <h2>Try the work</h2>
      <ul class="links">${j.tries.map(([a, b, c]) => `<li>${link(c, a)}<br>${esc(b)}</li>`).join("")}</ul>
      <h2>Courses to look at</h2>
      <ul class="links">${j.courses.map(([a, b, c]) => `<li>${link(c, b)}<br>${esc(a)}</li>`).join("")}</ul>
      <p class="src" style="margin-top:14px">Examples, not rankings. Check dates and entry requirements on each site.</p>
      <div class="acts"><a class="act" href="#job-${j.id}">See the figures</a><button class="act" data-clear>Remove this plan</button></div>
      <p class="src" style="margin-top:20px">Saved in this browser only.</p>`;
    $$("[data-step]").forEach((box) =>
      box.addEventListener("change", () => {
        saved.done = saved.done.filter((d) => d !== box.dataset.step);
        if (box.checked) saved.done.push(box.dataset.step);
        save();
      }),
    );
    $("[data-clear]").addEventListener("click", () => {
      saved.plan = null;
      save();
      draw("plan");
    });
  },
};

const pick = (id) => {
  if (!saved.picks.includes(id)) saved.picks = [...saved.picks, id].slice(-3);
  save();
  if (location.hash === "#compare") draw("compare");
  else location.hash = "compare";
};

const draw = (name, ...ids) => {
  marked = [];
  near = [];
  glow = null;
  hover = null;
  tip.hidden = true;
  const open = Object.hasOwn(pages, name) && (name !== "job" || job[ids[0]]);
  $(".stage").classList.toggle("open", !!open);
  $(".stage").classList.toggle("wide", name === "compare" || name === "jobs");
  main.innerHTML = "";
  if (open) pages[name](...ids);
  main.scrollTop = 0;
  measure();
  if (W) paint();
};

document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.by) {
    arrange(b.dataset.by);
    if (innerWidth <= 860 && b.closest("main")) field.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
  }
  if (b.dataset.pick) pick(b.dataset.pick);
  if (b.dataset.sort) location.hash = "jobs-" + b.dataset.sort;
  if (b.dataset.drop) {
    saved.picks = saved.picks.filter((id) => id !== b.dataset.drop);
    save();
    draw("compare");
    main.focus();
  }
  if (b.dataset.plan) {
    saved.plan = b.dataset.plan;
    save();
    location.hash = "plan";
  }
});
finder($(".intro .finder"), (id) => (location.hash = "job-" + id));
arrange("pay");
start(draw);
