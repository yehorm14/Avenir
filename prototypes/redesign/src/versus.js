const main = $("main");
const list = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
const share = (a, b) => (a !== null && b !== null && a + b > 0 ? (100 * a) / (a + b) : 50) + "%";
const num = (text, cap) =>
  `<div><span class="num ${text === none ? "text" : ""}">${text}</span><p class="cap">${cap}</p></div>`;
const both = () => [job[saved.picks[0]] ?? job[2134], job[saved.picks[1]] ?? job[2422]];

// Names the finding from the two figures, so the heading is always true for the chosen pair.
const finding = (a, b, value, more, same) => {
  if (value(a) === null || value(b) === null) return "One of these figures is not published";
  if (value(a) === value(b)) return same;
  return more(value(a) > value(b) ? a : b, Math.abs(value(a) - value(b)));
};

const payBars = (a, b) => {
  // Room is left on the right for the last label.
  const top = Math.ceil(Math.max(a.high ?? a.pay ?? 0, b?.high ?? b?.pay ?? 0, 40000) / 0.82 / 20000) * 20000;
  const at = (n) => (100 * n) / top + "%";
  const bar = (j, tone) =>
    j.pay === null
      ? `<div class="bar"><span>${esc(j.name)}: pay not published</span></div>`
      : `<div class="bar">${
          j.low && j.high
            ? `<i class="${tone}" style="left:${at(j.low)};width:${at(j.high - j.low)}"></i>`
            : `<i class="${tone}" style="left:0;width:${at(j.pay)}"></i>`
        }<b style="left:${at(j.pay)}"></b>${j.low && j.high ? `<span class="low" style="left:${at(j.low)}">${gbp(j.low)}</span><span class="far" style="left:${at(j.high)}">${gbp(j.high)}</span>` : ""}<span class="mid" style="left:${at(j.pay)}">${gbp(j.pay)}</span></div>`;
  const ticks = [];
  for (let n = 0; n <= top; n += top > 160000 ? 50000 : top > 120000 ? 40000 : 20000) ticks.push(`<span style="left:${at(n)}">${gbpK(n)}</span>`);
  return `<div class="scale ranges">${bar(a, "mine")}${b ? bar(b, "yours") : ""}<div class="ticks" aria-hidden="true">${ticks.join("")}</div></div>`;
};

const growthBars = (a, b) => {
  const most = Math.max(0.05, Math.abs(a.trend ?? 0), Math.abs(b.trend ?? 0));
  const bar = (j, tone) => {
    if (j.trend === null) return `<div class="bar"><span>${esc(j.name)}: ${none.toLowerCase()}</span></div>`;
    const long = (36 * Math.abs(j.trend)) / most;
    const up = j.trend >= 0;
    return `<div class="bar"><i class="${tone}" style="${up ? "left" : "right"}:50%;width:${long}%"></i><span style="${up ? "left" : "right"}:calc(${50 + long}% + 12px)">${pct(j.trend)}</span><b style="left:calc(50% - 2px)"></b></div>`;
  };
  return `<div class="scale">${bar(a, "mine")}${bar(b, "yours")}<div class="ticks" aria-hidden="true"><span style="left:0">Slower</span><span style="left:50%">Typical job</span><span style="left:100%">Faster</span></div></div>`;
};

const ways = (j, side) =>
  j.intro
    ? `<div class="${side}"><h3>${esc(j.name)}</h3>${list(j.days)}</div>`
    : `<div class="${side}"><h3>${esc(j.name)}</h3><p>Avenir has figures for this job but no study guide yet.</p></div>`;
const routes = (j, side) =>
  j.intro
    ? `<div class="${side}"><h3>${esc(j.name)}</h3><p>${esc(j.degree)}.</p>${j.start ? `<p style="margin-top:14px">Starter pay is about ${gbp(j.start[0])}.</p><p class="src" style="color:inherit">${source.start(j)}</p>` : ""}<div class="acts"><button class="act" data-plan="${j.id}">Plan this career</button></div></div>`
    : `<div class="${side}"><h3>${esc(j.name)}</h3><div class="acts"><a class="act" href="#job-${j.id}">See the figures</a></div></div>`;

const pages = {
  home() {
    const [a, b] = both();
    main.innerHTML = `
      <section class="split names">
        <h1 class="pair"><a href="#job-${a.id}">${esc(a.name)}</a><span class="or"> or </span><a href="#job-${b.id}">${esc(b.name)}</a></h1>
        <div class="pair">${num(gbp(a.pay), "middle yearly pay")}${num(gbp(b.pay), "middle yearly pay")}</div>
      </section>
      <div class="swap"><span class="finder" data-label="Change left job"></span><span class="finder" data-label="Change right job"></span></div>

      <section>
        <div class="lead"><h2>${finding(a, b, (j) => j.pay, (j, by) => `Middle pay is ${gbp(by)} higher for ${esc(one(j.name))}`, "Middle pay is the same")}</h2>
        <p>Each bar holds the middle half of the people in the job. The black line is the middle person.</p></div>
        ${payBars(a, b)}
        <p class="src pad" style="margin-top:14px">${source.pay({ widePay: a.widePay || b.widePay })}</p>
      </section>

      <section>
        <div class="lead"><h2>${finding(a, b, (j) => j.jobs, (j) => `More people work as ${esc(one(j.name))}`, "The same number of people do each job")}</h2>
        <p>The colours split at the true share of the two jobs.</p></div>
        <div class="split band" style="--at:${share(a.jobs, b.jobs)}"><div class="pair">${num(count(a.jobs), "people")}${num(count(b.jobs), "people")}</div></div>
        <p class="src pad" style="margin-top:14px">${source.jobs()}</p>
      </section>

      <section>
        <div class="lead"><h2>${finding(a, b, (j) => j.trend, (j) => `Growth was faster for ${esc(one(j.name))}`, "Both jobs grew at the same speed")}</h2>
        <p>Growth each year, measured against the typical UK job.</p></div>
        ${growthBars(a, b)}
        <p class="src pad" style="margin-top:14px">${source.trend({ wideTrend: a.wideTrend || b.wideTrend })}</p>
      </section>

      <section>
        <div class="lead"><h2>How much of the work could AI touch?</h2>
        <p>The colour fills up to the score out of 100. It is not the chance of losing the job.</p></div>
        <div class="tall">${[a, b].map((j, i) => `<div><i class="${i ? "yours" : "mine"}" style="height:${j.ai ?? 0}%"></i>${num(j.ai === null ? none : String(j.ai), "out of 100")}</div>`).join("")}</div>
        <p class="src pad" style="margin-top:14px">${source.ai()}</p>
      </section>

      <section>
        <div class="lead"><h2>Pay since 2007, after inflation</h2></div>
        <div class="line-box"></div>
        <p class="src pad">${source.past()}</p>
      </section>

      <section>
        <div class="lead"><h2>What you would do all day</h2></div>
        <div class="two">${ways(a, "mine")}${ways(b, "yours")}</div>
      </section>

      <section>
        <div class="lead"><h2>What to study first</h2></div>
        <div class="two">${routes(a, "mine")}${routes(b, "yours")}</div>
      </section>

      <section class="ink"><h2>Not sure which two to compare?</h2><a class="act" href="#quiz">Take the quiz</a></section>`;
    if (a.past.length || b.past.length) payLine($(".line-box"), [a, b]);
    else $(".line-box").innerHTML = "<p>No pay history is published for these jobs.</p>";
    $$(".swap .finder").forEach((el, i) => finder(el, (id) => put(id, i)));
  },

  jobs() {
    const top = paid.at(-1).pay;
    main.innerHTML = `
      <div class="top"><h1>All ${jobs.length} jobs</h1><div><p style="margin-bottom:14px">Highest pay first. Put one job on the orange side and one on the blue side.</p><span class="finder" data-label="Find a job"></span></div></div>
      <p class="pad" style="padding-bottom:28px"><a class="act" href="#home">Compare my two jobs</a></p>
      <ul class="all">${[...paid]
        .reverse()
        .concat(jobs.filter((j) => j.pay === null))
        .map(
          (j) =>
            `<li style="--w:${(100 * (j.pay ?? 0)) / top}%"><a href="#job-${j.id}">${esc(j.name)}</a><span>${gbp(j.pay)}</span><div class="put">${[0, 1].map((i) => `<button data-put="${j.id}" data-side="${i}" aria-pressed="${saved.picks[i] === j.id}">Put ${esc(j.name)} on the ${i ? "blue" : "orange"} side</button>`).join("")}</div></li>`,
        )
        .join("")}</ul>
      <p class="src pad" style="margin-top:20px">${source.pay()} Some figures are estimated from a wider group of jobs. Open a job to check.</p>`;
    finder($(".top .finder"), (id) => (location.hash = "job-" + id));
  },

  job(id) {
    const j = job[id];
    if (!j) return pages.jobs();
    const side = saved.picks[1] === id ? 1 : 0;
    main.innerHTML = `
      <section class="sheet" style="--c:var(--${side ? "b" : "a"})">
        <h1>${esc(j.name)}</h1>
        ${j.intro ? `<p>${esc(j.intro)}</p>` : `<p>Avenir has figures for this job but no study guide yet.</p>`}
        <div class="acts">${j.intro ? `<button class="act" data-plan="${j.id}">Plan this career</button>` : ""}<a class="act quiet" href="#home" data-against="${j.id}">Compare this job</a></div>
      </section>
      <section class="figs">
        <div><h2>Middle pay</h2><span class="num ${j.pay === null ? "text" : ""}">${gbp(j.pay)}</span><p class="src">${source.pay(j)}</p></div>
        <div><h2>People in the job</h2><span class="num ${j.jobs === null ? "text" : ""}">${count(j.jobs)}</span><p class="src">${source.jobs()}</p></div>
        <div><h2>Growth each year</h2><span class="num ${j.trend === null ? "text" : ""}">${pct(j.trend)}</span><p class="src">${source.trend(j)}</p></div>
        <div><h2>AI exposure, out of 100</h2><span class="num ${j.ai === null ? "text" : ""}">${j.ai ?? none}</span><p class="src">${source.ai()}</p></div>
      </section>
      ${j.low && j.high ? `<section><div class="lead" style="padding-top:20px"><h2>Half earn between ${gbp(j.low)} and ${gbp(j.high)}</h2></div>${payBars(j)}</section>` : ""}
      ${j.past.length ? `<section><div class="lead"><h2>Pay since 2007, after inflation</h2></div><div class="line-box"></div><p class="src pad">${source.past()}</p></section>` : ""}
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
    if (side) $$("i.mine").forEach((i) => (i.className = "yours"));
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
      main.innerHTML = `<div class="ask"><div><h1>${esc(q.title)}</h1><div><p>Question ${step + 1} of ${DATA.quiz.length}. This is a way to explore, not a tested assessment.</p>${step ? `<div class="acts" style="margin-top:16px"><a class="act quiet" href="#quiz-${step - 1}">Back</a></div>` : ""}</div></div>
        <div class="opts">${q.options.map((o, i) => `<button data-answer="${i}" aria-pressed="${saved.answers[q.id] === i}"><b>${esc(o.text)}</b>${esc(o.detail)}</button>`).join("")}</div></div>`;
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
    const best = matches();
    const [a, b] = best;
    main.innerHTML = `
      <section class="split names"><h1 class="pair"><a href="#job-${a.job.id}">${esc(a.job.name)}</a><span class="or"> and </span><a href="#job-${b.job.id}">${esc(b.job.name)}</a></h1>
      <div class="pair">${num(String(a.fit), "interest score out of 100")}${num(String(b.fit), "interest score out of 100")}</div></section>
      <div class="lead"><h2>These two fit your answers best</h2><div><p>Avenir compared your answers with ${guided.length} jobs that have a study guide.</p><div class="acts"><button class="act" data-duel>Compare these two</button><button class="act quiet" data-again>Start again</button></div></div></div>
      <ul class="all" style="margin-top:28px">${best.slice(2, 7).map(({ job: j, fit }) => `<li style="--w:${fit}%"><a href="#job-${j.id}">${esc(j.name)}</a><span>${fit} out of 100</span></li>`).join("")}</ul>`;
    $("[data-duel]").addEventListener("click", () => {
      saved.picks = [a.job.id, b.job.id];
      save();
      location.hash = "home";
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
      main.innerHTML = `<section class="sheet"><h1>No plan yet</h1><p>Open a job and press Plan this career. Your plan then shows what to do first.</p><div class="acts"><a class="act" href="#home">Compare two jobs</a><a class="act quiet" href="#jobs">See all jobs</a></div></section>`;
      return;
    }
    main.innerHTML = `
      <section class="sheet" style="--c:var(--${saved.picks[1] === j.id ? "b" : "a"})"><h1>${esc(j.name)}</h1><p>Your plan, saved in this browser only.</p></section>
      <div class="lead"><h2>Do these first</h2></div>
      <ol class="steps">${j.steps.map((s, i) => `<li><label><input type="checkbox" data-step="${j.id}.${i}" ${saved.done.includes(`${j.id}.${i}`) ? "checked" : ""}><span>${esc(s)}</span></label></li>`).join("")}</ol>
      <section class="solo">
        <div><h2>Try the work</h2><ul>${j.tries.map(([a, b, c]) => `<li>${link(c, a)}<br>${esc(b)}</li>`).join("")}</ul></div>
        <div><h2>Courses to look at</h2><ul>${j.courses.map(([a, b, c]) => `<li>${link(c, b)}, ${esc(a)}</li>`).join("")}</ul><p class="src" style="margin-top:14px">Examples, not rankings. Check dates and entry requirements on each site.</p>
        <div class="acts"><a class="act quiet" href="#job-${j.id}">See the figures</a><button class="act quiet" data-clear>Remove this plan</button></div></div>
      </section>`;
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
    scrollTo(0, y);
  } else
    $$("[data-put]").forEach((b) => b.setAttribute("aria-pressed", next[b.dataset.side] === b.dataset.put));
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b?.dataset.put) put(b.dataset.put, +b.dataset.side);
  if (b?.dataset.plan) {
    saved.plan = b.dataset.plan;
    save();
    location.hash = "plan";
  }
});
start((name, ...ids) => (Object.hasOwn(pages, name) ? pages[name] : pages.home)(...ids));
