const main = $("main");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const list = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
const both = () => [job[saved.picks[0]] ?? job[2134], job[saved.picks[1]] ?? job[2422]];
const mid = (a, b, t) => a + (b - a) * t;
const clamp = (low, n, high) => Math.max(low, Math.min(high, n));

/* ---------- Fitting letters ----------
   Every word is measured once at 100px in 18 cuts of the font. Width is linear along the font's
   width axis, so the exact cut that fills a line can be worked out without asking the browser again. */
const WIDE = [50, 150];
const HEAVY = [100, 200, 300, 400, 500, 600, 700, 800, 900];
const CAP = 0.68; // capital height, in em
const RISE = 0.8; // top of the font's box to the baseline, in em
const EDGE = 0.045; // blank edges of a line's first and last letters, in em
const cut = (wide, heavy) => `"wdth" ${wide.toFixed(2)},"wght" ${heavy.toFixed(1)}`;
const known = new Map();
const measure = (words) => {
  const fresh = [...new Set(words)].filter((w) => !known.has(w));
  if (!fresh.length) return;
  const box = document.createElement("div");
  box.className = "measure";
  box.innerHTML = fresh
    .map((w) => WIDE.map((x) => HEAVY.map((h) => `<span style='font-variation-settings:${cut(x, h)}'>${esc(w)}</span>`).join("")).join(""))
    .join("");
  document.body.append(box);
  const size = [...box.children].map((s) => s.getBoundingClientRect().width / 100);
  box.remove();
  fresh.forEach((w, i) => known.set(w, WIDE.map((_, x) => size.slice((i * 2 + x) * 9, (i * 2 + x + 1) * 9))));
};
// Width of a line in em at the narrowest and the widest cut, for one weight.
const spread = (words, heavy) => {
  const at = clamp(0, heavy / 100 - 1, 8);
  const i = Math.min(7, Math.floor(at));
  const one = (w, x) => mid(known.get(w)[x][i], known.get(w)[x][i + 1], at - i);
  return [0, 1].map((x) => words.reduce((n, w) => n + one(w, x), (words.length - 1) * one(" ", x)));
};
// A comma or bracket hangs below its line, so those names get more air between lines.
const gapOf = (lines) => (lines.slice(0, -1).some((l) => /[,;()Qgjpqy]/.test(l.join(""))) ? 0.3 : 0.13);
const tallest = (lines) => lines.length * CAP + (lines.length - 1) * gapOf(lines);
// Largest letters that fit the box, then the width that makes each line fill it.
const solve = (lines, w, h, heavy, most = Infinity) => {
  const sizes = lines.map((l) => spread(l, heavy));
  // Heavy letters fill in and touch at the narrow end of the font, so they stop a little sooner.
  const tight = clamp(0, (heavy - 400) / 500, 1) * 0.15;
  const size = Math.min(most, h / tallest(lines), ...sizes.map((s) => w / (mid(...s, tight) - EDGE)));
  return { size, heavy, wide: sizes.map(([a, b]) => clamp(50, 50 + (100 * (w / size + EDGE - a)) / (b - a), 150)) };
};
// Every way to break a name into n lines, keeping the longest line as short as possible.
const breaks = (text, most) => {
  const words = text.split(/\s+/);
  measure([...words, " "]);
  const long = (l) => spread(l, 600)[0];
  const best = (ws, n) => {
    if (n === 1) return [ws];
    let win = null;
    for (let i = 1; i <= ws.length - n + 1; i++) {
      const way = [ws.slice(0, i), ...best(ws.slice(i), n - 1)];
      const worst = Math.max(...way.map(long));
      if (!win || worst < win.worst) win = Object.assign(way, { worst });
    }
    return win;
  };
  return Array.from({ length: Math.min(most, words.length) }, (_, i) => best(words, i + 1));
};
const lineHtml = (lines) => lines.map((l) => `<span class="line-of">${l.map(esc).join(" ")}</span>`).join(" ");
const setLines = (el, lines, fit) => {
  const pitch = CAP + gapOf(lines);
  el.style.height = tallest(lines) * fit.size + "px";
  el.style.fontSize = fit.size + "px";
  el.style.lineHeight = pitch;
  // Put the top of the capitals, not the top of the font's box, on the top edge.
  el.style.setProperty("--up", CAP - pitch / 2 - (RISE - 0.24) / 2 + "em");
  [...el.children].forEach((s, i) => (s.style.fontVariationSettings = cut(fit.wide[i], fit.heavy)));
};

// Headings that fill their column: <h1 data-fill="700" data-most="4" data-tall="300">
const fillAll = (root = main) => {
  for (const el of $$("[data-fill]", root)) {
    el.dataset.text ??= el.textContent.trim();
    const w = el.parentElement.clientWidth - (el.dataset.inset ? 0 : pads(el.parentElement));
    if (w <= 0) continue;
    const text = el.dataset.caps === undefined ? el.dataset.text : el.dataset.text.toUpperCase();
    const tall = Math.min(+el.dataset.tall, innerHeight * 0.62);
    const ways = breaks(text, +el.dataset.most).map((lines) => ({ lines, fit: solve(lines, w, tall, +el.dataset.fill) }));
    // Prefer the way with the biggest letters whose lines all reach the edge.
    const score = ({ lines, fit }) => fit.size * (fit.wide.some((x) => x >= 150) ? 0.6 : 1) * (Math.min(...fit.wide) < 56 ? 0.94 : 1) + lines.length * 0.01;
    const { lines, fit } = ways.reduce((a, b) => (score(b) > score(a) ? b : a));
    el.innerHTML = lineHtml(lines);
    setLines(el, lines, fit);
  }
};
// The figures on a job page: one size for all four, as large as the widest one allows.
const fillFigures = () => {
  const nums = $$("[data-rank]");
  if (!nums.length) return;
  const words = nums.map((n) => n.textContent);
  measure([...words, " "]);
  const cuts = nums.map((n) => [50 + 100 * n.dataset.rank, 260 + 640 * n.dataset.rank]);
  const size = Math.min(96, ...cuts.map(([x, h], i) => (0.98 * nums[i].parentElement.clientWidth) / mid(...spread([words[i]], h), (x - 50) / 100)));
  nums.forEach((n, i) => {
    n.style.fontSize = size + "px";
    n.style.fontVariationSettings = cut(...cuts[i]);
  });
};
const pads = (el) => {
  const s = getComputedStyle(el);
  return parseFloat(s.paddingLeft) + parseFloat(s.paddingRight);
};

/* ---------- The stage: two names, one space ----------
   `share` is the orange side's part of the space, 0 to 1. Null means a figure is missing. */
const stageHtml = (a, b, tag = "h1") =>
  `<div class="stage"><${tag} class="names">${[a, b]
    .map((j, i) => `${i ? '<span class="or"> or </span>' : ""}<a class="side side-${i ? "b" : "a"}" href="#job-${j.id}"><span class="name"></span></a>`)
    .join("")}</${tag}></div>`;

const makeStage = (el, pair, shares) => {
  const sides = $$(".side", el);
  const names = $$(".name", el);
  let W, H, stacked, pad, edge, ways, floor, frame;
  let now = 0.5;
  let round = 0;
  const heavyOf = (s) => clamp(stacked ? 330 : 240, 600 + (s - 0.5) * 1500, 900);
  const roomOf = (s) => {
    const w = (stacked ? W : W * s) - edge - (stacked ? edge : pad);
    const h = (stacked ? H * s : H) - 2 * pad;
    return [Math.max(1, w), Math.max(1, h)];
  };
  // Smallest part of the space in which this name can still be read.
  const least = (lines) => {
    if (stacked) return (tallest(lines) * 25 + 2 * pad) / H;
    return (Math.max(...lines.map((l) => Math.max(spread(l, 240)[0] * 62, l.join(" ").length * 8.5))) + edge + pad) / W;
  };
  const hold = (s) => (s === null ? 0.5 : clamp(floor[0], s, 1 - floor[1]));
  const draw = (s) => {
    now = s;
    [s, 1 - s].forEach((part, i) => {
      sides[i].style[stacked ? "height" : "width"] = part * 100 + "%";
      sides[i].style[stacked ? "width" : "height"] = "100%";
      setLines(names[i], ways[i], solve(ways[i], ...roomOf(part), heavyOf(part)));
    });
  };
  const notes = () =>
    $$("[data-round]").forEach((step, i) => {
      const s = shares[i];
      const note = $(".held", step);
      if (!note || s === null) return;
      const held = Math.abs(hold(s) - s) > 0.005;
      note.hidden = !held;
      if (held) note.textContent = `The ${s < 0.5 ? "orange" : "blue"} side is drawn larger than its true part here, so its name can still be read.`;
    });
  const layout = () => {
    if (el.clientWidth === W && el.clientHeight === H) return;
    W = el.clientWidth;
    H = el.clientHeight;
    if (!W || !H) return;
    stacked = W < 900;
    el.classList.toggle("stacked", stacked);
    // The outer edge of each name lines up with the page margin.
    edge = clamp(16, W * 0.034, 52);
    pad = stacked ? 14 : clamp(16, W * 0.018, 28);
    sides.forEach((s, i) => (s.style.padding = stacked ? `0 ${edge}px` : i ? `0 ${edge}px 0 ${pad}px` : `0 ${pad}px 0 ${edge}px`));
    // One set of line breaks for all rounds, so letters stretch and never jump to another line.
    floor = [0, 0];
    ways = pair.map((j, i) => {
      const parts = shares.map((s) => (s === null ? 0.5 : i ? 1 - s : s)).map((s) => clamp(0.14, s, 0.86));
      // Big letters first, then a block that fills the height.
      const score = (lines) => parts.reduce((n, s) => n + Math.log(solve(lines, ...roomOf(s), heavyOf(s)).size) * 1.5 + Math.log(tallest(lines)) * 0.5, 0);
      return breaks(j.name.toUpperCase(), 5).reduce((a, b) => (score(b) > score(a) + 0.01 && least(b) < 0.42 ? b : a));
    });
    names.forEach((n, i) => (n.innerHTML = lineHtml(ways[i])));
    floor = ways.map((l) => Math.min(0.46, least(l)));
    cancelAnimationFrame(frame);
    notes();
    draw(hold(shares[round]));
  };
  const go = (n, from) => {
    round = n;
    sides.forEach((s, i) => s.classList.toggle("missing", shares[n] === null && el.missing(n, i)));
    const to = hold(shares[n]);
    if (from !== undefined) draw(from);
    cancelAnimationFrame(frame);
    if (still.matches || Math.abs(to - now) < 0.001) return draw(to);
    const first = now;
    const begun = performance.now();
    const tick = (t) => {
      const p = clamp(0, (t - begun) / 850, 1);
      draw(mid(first, to, 1 - (1 - p) ** 4));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };
  el.missing = () => false;
  layout();
  new ResizeObserver(layout).observe(el);
  return { go, get round() { return round; } };
};

/* ---------- Words for each round ---------- */
const finding = (a, b, key, more, same) => {
  const x = a[key];
  const y = b[key];
  if (x === null && y === null) return "Neither figure is published";
  if (x === null || y === null) return `There is no published figure for ${esc(one((x === null ? a : b).name))}`;
  return x === y ? same : more(x > y ? a : b, Math.abs(x - y));
};
const parts = (s) => {
  const left = s > 0 && s < 1 ? clamp(1, Math.round(s * 100), 99) : Math.round(s * 100);
  return `Orange has ${left}% of it and blue has ${100 - left}%.`;
};
const half = "With a figure missing, each name simply gets half.";
const added = (a, b, key) => (a[key] === null || b[key] === null || a[key] + b[key] <= 0 ? null : a[key] / (a[key] + b[key]));
const figure = (text, name, side) =>
  `<div class="${side}"><span class="num ${text === none ? "text" : ""}">${text}</span><p>${esc(name)}</p></div>`;
const rounds = (a, b) => [
  {
    share: added(a, b, "pay"),
    key: "pay",
    head: finding(a, b, "pay", (j, by) => `Middle pay is ${gbp(by)} higher for ${esc(one(j.name))}`, "Middle pay is the same"),
    how: (s) => `The two figures added together fill the space. ${parts(s)}`,
    show: (j) => gbp(j.pay),
    src: source.pay({ widePay: a.widePay || b.widePay }),
  },
  {
    share: added(a, b, "jobs"),
    key: "jobs",
    head: finding(a, b, "jobs", (j) => `More people work as ${esc(one(j.name))}`, "The same number of people do each job"),
    how: (s) => `All the people in both jobs fill the space. ${parts(s)}`,
    show: (j) => count(j.jobs),
    src: source.jobs(),
  },
  {
    // Growth can be below zero, so it has no share. Each side starts level and wins space by its lead.
    share: a.trend === null || b.trend === null ? null : clamp(0, 0.5 + 2 * (a.trend - b.trend), 1),
    key: "trend",
    head: finding(a, b, "trend", (j) => `Growth was faster for ${esc(one(j.name))}`, "Both jobs grew at the same speed"),
    how: () => "Growth can be below zero, so both names start with half. Each percentage point ahead wins 2% more of the space.",
    show: (j) => pct(j.trend),
    src: source.trend({ wideTrend: a.wideTrend || b.wideTrend }),
  },
  {
    share: added(a, b, "ai"),
    key: "ai",
    head: finding(a, b, "ai", (j) => `AI could touch more of the work for ${esc(one(j.name))}`, "AI could touch the same amount of work in both jobs"),
    how: (s) => `Scores out of 100. More space means more of the work AI tools could touch, not a better or worse job. ${parts(s)}`,
    show: (j) => (j.ai === null ? none : String(j.ai)),
    src: source.ai(),
  },
];

/* ---------- The one bar chart ---------- */
const rangeBars = (pair, tones) => {
  const all = pair.flatMap((j) => [j.high, j.pay]).filter(Boolean);
  if (!all.length) return "";
  const step = Math.max(...all) > 100000 ? 40000 : 20000;
  const top = Math.ceil(Math.max(...all) / step) * step;
  const at = (n) => (100 * n) / top + "%";
  const row = (j, tone) => {
    const range = j.low && j.high;
    const words = j.pay === null ? "Pay not published" : range ? `Half earn ${gbp(j.low)} to ${gbp(j.high)}. The middle is ${gbp(j.pay)}.` : `The middle is ${gbp(j.pay)}. The range is not published.`;
    return `<div class="row"><p>${pair.length > 1 ? `<b>${esc(j.name)}</b> ${words}` : `The black line is the middle person, on ${gbp(j.pay)}.`}</p>${
      j.pay === null ? "" : `<div class="track">${range ? `<i class="${tone}" style="left:${at(j.low)};width:${at(j.high - j.low)}"></i>` : ""}<b style="left:${at(j.pay)}"></b></div>`
    }</div>`;
  };
  let ticks = "";
  for (let n = 0; n <= top; n += step) ticks += `<span style="left:${at(n)}">${gbpK(n)}</span>`;
  return `<div class="ranges">${pair.map((j, i) => row(j, tones[i])).join("")}<div class="ticks" aria-hidden="true">${ticks}</div></div>`;
};

const pages = {
  home() {
    const [a, b] = both();
    const all = rounds(a, b);
    main.innerHTML = `
      <div class="swap"><span class="finder" data-label="Change orange job"></span><span class="finder" data-label="Change blue job"></span></div>
      <section class="fight">
        ${stageHtml(a, b)}
        ${all
          .map(
            (r, i) => `<div class="step" data-round="${i}">
          <div class="say"><h2>${r.head}</h2><div><p>${r.share === null ? half : r.how(r.share)}</p><p class="held" hidden></p></div></div>
          <div class="pair">${figure(r.show(a), a.name, "mine")}${figure(r.show(b), b.name, "yours")}</div>
          <p class="src">${r.src}</p>
        </div>`,
          )
          .join("")}
      </section>

      <section class="part">
        <h2>Pay is a range, not one number</h2>
        ${rangeBars([a, b], ["mine", "yours"])}
        <p class="src">${source.pay({ widePay: a.widePay || b.widePay })} The bar holds the middle half of the people in the job.</p>
      </section>

      <section class="part">
        <h2>Pay since 2007, after inflation</h2>
        ${a.past.length || b.past.length ? '<div class="line-box"></div>' : "<p>No pay history is published for these jobs.</p>"}
        <p class="src">${source.past()}</p>
      </section>

      <section class="part">
        <h2>What you would do all day</h2>
        <div class="two">${[a, b].map((j, i) => `<div class="${i ? "yours" : "mine"}"><h3>${esc(j.name)}</h3>${j.intro ? list(j.days) : "<p>Avenir has figures for this job but no study guide yet.</p>"}</div>`).join("")}</div>
      </section>

      <section class="part">
        <h2>What to study first</h2>
        <div class="two">${[a, b]
          .map(
            (j, i) => `<div class="${i ? "yours" : "mine"}"><h3>${esc(j.name)}</h3>${
              j.intro
                ? `<p>${esc(j.degree)}.</p>${j.start ? `<p>Starter pay is about ${gbp(j.start[0])}.</p><p class="src">${source.start(j)}</p>` : ""}<div class="acts"><button class="act" data-plan="${j.id}">Plan this career</button></div>`
                : `<p>No study guide yet.</p><div class="acts"><a class="act" href="#job-${j.id}">See the figures</a></div>`
            }</div>`,
          )
          .join("")}</div>
      </section>

      <a class="end-line" href="#quiz"><span data-fill="760" data-caps data-most="2" data-tall="230">Not sure? Take the quiz</span></a>`;
    if (a.past.length || b.past.length) payLine($(".line-box"), [a, b]);
    $$(".swap .finder").forEach((el, i) => finder(el, (id) => put(id, i)));

    const el = $(".stage");
    const stage = makeStage(el, [a, b], all.map((r) => r.share));
    el.missing = (n, i) => [a, b][i][all[n].key] === null;
    // The round being read is the one crossing a line 72% of the way down the window.
    const steps = $$("[data-round]");
    const sticks = getComputedStyle(el).position === "sticky";
    const reading = () => (sticks ? Math.max(0, steps.findLastIndex((s) => s.getBoundingClientRect().top < innerHeight * 0.72)) : 0);
    // A stage that is thrown away on the next page takes its observer with it.
    const first = () => {
      stage.go(reading(), 0.5);
      if (!sticks) return;
      const watch = new IntersectionObserver(
        () => {
          const n = reading();
          if (n !== stage.round) stage.go(n);
        },
        { rootMargin: "-72% 0px -27% 0px" },
      );
      steps.forEach((s) => watch.observe(s));
    };
    first();
  },

  jobs() {
    const top = paid.at(-1).pay;
    // Letters keep step with pay. Rounded a little so 412 rows share a few cuts of the font.
    const letters = (j) => {
      if (j.pay === null) return cut(80, 400);
      const p = j.pay / top;
      return cut(Math.round((50 + 100 * p) / 3) * 3, Math.round((230 + 670 * p) / 30) * 30);
    };
    main.innerHTML = `
      <div class="top"><h1><span data-fill="800" data-caps data-most="1" data-tall="200">All ${jobs.length} jobs</span></h1></div>
      <div class="part tools"><p>The wider and heavier the name, the higher the middle pay. Put one job on the orange side and one on the blue side.</p><div><span class="finder" data-label="Find a job"></span><a class="act" href="#home">Compare my two jobs</a></div></div>
      <ul class="all">${[...paid]
        .reverse()
        .concat(jobs.filter((j) => j.pay === null))
        .map(
          (j) =>
            `<li><a href="#job-${j.id}" style='font-variation-settings:${letters(j)}'>${esc(j.name)}</a><span>${gbp(j.pay)}</span><div class="put">${[0, 1].map((i) => `<button data-put="${j.id}" data-side="${i}" aria-pressed="${saved.picks[i] === j.id}">Put ${esc(j.name)} on the ${i ? "blue" : "orange"} side</button>`).join("")}</div></li>`,
        )
        .join("")}</ul>
      <p class="src part">${source.pay()} Some figures are estimated from a wider group of jobs. Open a job to check.</p>`;
    finder($(".tools .finder"), (id) => visit("job-" + id));
  },

  job(id) {
    const j = job[id];
    if (!j) return pages.jobs();
    const side = saved.picks[1] === id ? 1 : 0;
    const tone = side ? "yours" : "mine";
    // How many jobs have a lower figure. The letters widen with that rank.
    const fig = (title, key, text, src) => {
      const others = jobs.filter((o) => o[key] !== null && o !== j);
      const above = j[key] === null ? null : others.filter((o) => o[key] < j[key]).length / others.length;
      const look = above === null ? "" : ` data-rank="${above}"`;
      return `<div><h2>${title}</h2><span class="num ${above === null ? "text" : ""}"${look}>${text}</span>${above === null ? "" : `<p>Higher than ${Math.floor(above * 100)}% of the other jobs.</p>`}<p class="src">${src}</p></div>`;
    };
    main.innerHTML = `
      <section class="sheet side-${side ? "b" : "a"}">
        <h1 data-fill="760" data-caps data-most="5" data-tall="350">${esc(j.name)}</h1>
        <div class="under"><p>${j.intro ? esc(j.intro) : "Avenir has figures for this job but no study guide yet."}</p>
        <div class="acts">${j.intro ? `<button class="act" data-plan="${j.id}">Plan this career</button>` : ""}<a class="act ${j.intro ? "quiet" : ""}" href="#home" data-against="${j.id}">Compare this job</a></div></div>
      </section>
      <p class="part key">Wide, heavy figures are high for a UK job. Narrow, light ones are low.</p>
      <section class="figs">
        ${fig("Middle pay", "pay", gbp(j.pay), source.pay(j))}
        ${fig("People in the job", "jobs", count(j.jobs), source.jobs())}
        ${fig("Growth each year", "trend", pct(j.trend), source.trend(j))}
        ${fig("AI exposure, out of 100", "ai", j.ai ?? none, source.ai())}
      </section>
      ${j.low && j.high ? `<section class="part"><h2>Half earn between ${gbp(j.low)} and ${gbp(j.high)}</h2>${rangeBars([j], [tone])}</section>` : ""}
      ${j.past.length ? `<section class="part"><h2>Pay since 2007, after inflation</h2><div class="line-box"></div><p class="src">${source.past()}</p></section>` : ""}
      ${
        j.intro
          ? `<section class="solo">
        <div><h2>What you would do</h2>${list(j.days)}</div>
        <div><h2>Skills to practise</h2>${list(j.skills)}</div>
        <div><h2>Courses to look at</h2><ul>${j.courses.map(([a, b, c]) => `<li>${link(c, b)}, ${esc(a)}</li>`).join("")}</ul></div>
        <div><h2>Close to this job</h2><ul>${j.near.map((n) => `<li><a href="#job-${n}">${esc(job[n].name)}</a>, ${gbp(job[n].pay)}</li>`).join("")}</ul></div>
      </section>`
          : ""
      }`;
    fillAll();
    fillFigures();
    if (j.past.length) payLine($(".line-box"), side ? [{ past: [], name: "" }, j] : [j]);
    // Keep this job on its own side and leave the other side as it was.
    $("[data-against]").addEventListener("click", () => {
      saved.picks[side] = j.id;
      save();
    });
  },

  quiz(at) {
    const step = Math.min(DATA.quiz.length, Math.max(0, +at || 0));
    const q = DATA.quiz[step];
    if (q) {
      main.innerHTML = `<div class="ask"><div class="side-a"><h1 data-fill="760" data-caps data-most="7" data-tall="520">${esc(q.title)}</h1><div class="foot"><p>Question ${step + 1} of ${DATA.quiz.length}. This is a way to explore, not a tested assessment.</p>${step ? `<a class="act quiet" href="#quiz-${step - 1}">Back</a>` : ""}</div></div>
        <div class="opts side-b">${q.options.map((o, i) => `<button data-answer="${i}" aria-pressed="${saved.answers[q.id] === i}"><b>${esc(o.text)}</b><span>${esc(o.detail)}</span></button>`).join("")}</div></div>`;
      fitOptions();
      $$("[data-answer]").forEach((b) =>
        b.addEventListener("click", () => {
          saved.answers[q.id] = +b.dataset.answer;
          save();
          $$("[data-answer]").forEach((o) => o.setAttribute("aria-pressed", o === b));
          visit("quiz-" + (step + 1));
        }),
      );
      return;
    }
    if (!interests().length) return pages.quiz(0);
    const best = matches();
    const [a, b] = best;
    main.innerHTML = `
      ${stageHtml(a.job, b.job)}
      <div class="part result"><h2>These two fit your answers best</h2>
        <div class="pair">${figure(String(a.fit), "interest score out of 100", "mine")}${figure(String(b.fit), "interest score out of 100", "yours")}</div>
        <p>Avenir compared your answers with ${guided.length} jobs that have a study guide. The closer the scores, the more evenly the names share the space.</p>
        <div class="acts"><button class="act" data-duel>Compare these two</button><button class="act quiet" data-again>Start again</button></div></div>
      <div class="part"><h2>Next closest</h2></div>
      <ul class="all plain">${best.slice(2, 7).map(({ job: j, fit }) => `<li><a href="#job-${j.id}" style='font-variation-settings:${cut(50 + fit, 230 + 6.7 * fit)}'>${esc(j.name)}</a><span>${fit} out of 100</span></li>`).join("")}</ul>`;
    makeStage($(".stage"), [a.job, b.job], [a.fit + b.fit ? a.fit / (a.fit + b.fit) : null]).go(0, 0.5);
    $("[data-duel]").addEventListener("click", () => {
      saved.picks = [a.job.id, b.job.id];
      save();
      visit("home");
    });
    $("[data-again]").addEventListener("click", () => {
      saved.answers = {};
      save();
      visit("quiz-0");
    });
  },

  plan() {
    const j = job[saved.plan];
    if (!j) {
      main.innerHTML = `<section class="sheet side-a"><h1 data-fill="760" data-caps data-most="1" data-tall="260">No plan yet</h1><div class="under"><p>Open a job and press Plan this career. Your plan then shows what to do first.</p><div class="acts"><a class="act" href="#home">Compare two jobs</a><a class="act quiet" href="#jobs">See all jobs</a></div></div></section>`;
      return fillAll();
    }
    main.innerHTML = `
      <section class="sheet side-${saved.picks[1] === j.id ? "b" : "a"}"><h1 data-fill="760" data-caps data-most="4" data-tall="300">${esc(j.name)}</h1><div class="under"><p>Your plan, saved in this browser only. Tick a step and its letters go light. What stays heavy is still to do.</p></div></section>
      <ol class="steps" aria-label="Do these first">${j.steps.map((s, i) => `<li><label><input type="checkbox" data-step="${j.id}.${i}" ${saved.done.includes(`${j.id}.${i}`) ? "checked" : ""}><span>${esc(s)}</span></label></li>`).join("")}</ol>
      <section class="solo">
        <div><h2>Try the work</h2><ul>${j.tries.map(([a, b, c]) => `<li>${link(c, a)}<br>${esc(b)}</li>`).join("")}</ul></div>
        <div><h2>Courses to look at</h2><ul>${j.courses.map(([a, b, c]) => `<li>${link(c, b)}, ${esc(a)}</li>`).join("")}</ul><p class="src">Examples, not rankings. Check dates and entry requirements on each site.</p>
        <div class="acts"><a class="act quiet" href="#job-${j.id}">See the figures</a><button class="act quiet" data-clear>Remove this plan</button></div></div>
      </section>`;
    fillAll();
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
      pages.plan();
    });
  },
};

// Each line of an answer rests narrow and can stretch to exactly the width of its row.
const fitOptions = () => {
  const opts = $$("[data-answer] b");
  if (!opts.length) return;
  const row = opts[0].parentElement;
  const w = row.clientWidth - pads(row);
  const ways = opts.map((b) => breaks((b.dataset.text ??= b.textContent), 2));
  const sizeOf = (n) => Math.min(...ways.flatMap((way) => way[n].map((l) => w / mid(...spread(l, 850), 0.3))));
  const n = sizeOf(0) < 23 ? 1 : 0;
  const size = Math.min(sizeOf(n), 40);
  opts.forEach((b, i) => {
    const lines = ways[i][n];
    const on = solve(lines, w, 999, 850, size).wide;
    const off = solve(lines, w, 999, 560, size).wide;
    b.style.fontSize = size + "px";
    b.innerHTML = lines.map((l, k) => `<span style='--on:${cut(on[k], 850)};--off:${cut(Math.min(68, off[k]), 560)}'>${l.map(esc).join(" ")}</span>`).join(" ");
  });
};

// A job can only be on one side. Choosing the other side's job swaps them.
const put = (id, side) => {
  const [a, b] = both().map((j) => j.id);
  const next = [a, b];
  if (next[1 - side] === id) next.reverse();
  else next[side] = id;
  saved.picks = next;
  save();
  if (["", "#home"].includes(location.hash)) {
    const y = scrollY;
    pages.home();
    fillAll();
    scrollTo(0, y);
    $$(".swap input")[side].blur();
  } else
    $$("[data-put]").forEach((b) => b.setAttribute("aria-pressed", next[b.dataset.side] === b.dataset.put));
};

/* ---------- Moving between pages ----------
   The orange and blue fields carry over from page to page where the browser has view transitions.
   Elsewhere the new page simply appears. Back returns to where you were on the page. */
let forward = false;
let shown = "";
const seen = {};
const visit = (hash) => {
  forward = true;
  location.hash = hash;
};
const render = () => {
  const hash = location.hash.slice(1) || "home";
  const [name, ...ids] = hash.split("-");
  const page = Object.hasOwn(pages, name) ? name : "home";
  document.body.dataset.page = page;
  pages[page](...ids);
  fillAll();
  fillFigures();
  shown = hash;
  $$("[data-nav]").forEach((a) =>
    a.dataset.nav.split(" ").includes(name) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"),
  );
};
addEventListener("scroll", () => (seen[shown] = scrollY), { passive: true });
addEventListener("hashchange", () => {
  const y = forward ? 0 : (seen[location.hash.slice(1) || "home"] ?? 0);
  forward = false;
  const change = () => {
    render();
    // A colour with no place on the new page slides away instead of fading over it.
    document.documentElement.dataset.gone = ["a", "b"].filter((x) => !$(".side-" + x)).join(" ");
    $("main").focus({ preventScroll: true });
    scrollTo(0, y);
  };
  if (!document.startViewTransition || still.matches || document.hidden) return change();
  const moving = document.startViewTransition(change);
  // A second click cuts the first change short, which is fine.
  moving.ready.catch(() => {});
  moving.finished.catch(() => {});
});
document.addEventListener("click", (e) => {
  if (e.target.closest('a[href^="#"]')) forward = true;
  const b = e.target.closest("button");
  if (b?.dataset.put) put(b.dataset.put, +b.dataset.side);
  if (b?.dataset.plan) {
    saved.plan = b.dataset.plan;
    save();
    visit("plan");
  }
});
let width = innerWidth;
addEventListener("resize", () => {
  if (innerWidth === width) return;
  width = innerWidth;
  fillAll();
  fillFigures();
  fitOptions();
});
// Letters can only be measured once the font is ready. If it never is, carry on without it.
Promise.race([document.fonts.load('600 20px "Anybody"', "Aa£1"), new Promise((r) => setTimeout(r, 1500))])
  .catch(() => {})
  .then(render);
