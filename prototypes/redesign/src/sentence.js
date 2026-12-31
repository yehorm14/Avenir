const main = $("main");
const low = 15000;
const high = 125000;
const at = (n) => Math.max(0, Math.min(100, (100 * (n - low)) / (high - low))) + "%";
const list = (items) => `<ul class="plain">${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;

// Facts in words. Each one is worked out from the figures, never typed in.
const lessPaid = (j) => paid.filter((k) => k.pay < j.pay).length;
const growth = (j) => {
  if (j.trend === null) return "Recent growth is not published";
  const by = Math.abs(j.trend * 100).toFixed(1) + "%";
  if (Math.abs(j.trend) < 0.005) return "The job grew at about the same speed as the typical job";
  return j.trend > 0
    ? `The job grew <b>${by} a year</b> faster than the typical job`
    : `The job fell behind the typical job by <b>${by} a year</b>`;
};
const spark = (j) => {
  if (j.past.length < 2) return "";
  const pays = j.past.map((p) => p[1]);
  const [min, max] = [Math.min(...pays), Math.max(...pays)];
  const pts = j.past.map(([y, p]) => `${2 + ((y - 2007) / 18) * 92},${28 - (24 * (p - min)) / (max - min || 1)}`);
  return `<svg class="in" viewBox="0 0 98 32" role="img" aria-label="Pay after inflation, 2007 to 2025"><polyline points="${pts.join(" ")}" fill="none" stroke="#007a4d" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
};
const bar = (j) =>
  j.pay === null
    ? `<span></span>`
    : `<span class="bar" aria-hidden="true">${j.low && j.high ? `<i style="left:${at(j.low)};right:calc(100% - ${at(j.high)})"></i>` : ""}<b style="left:${at(j.pay)}"></b></span>`;
const row = (j, figure) =>
  `<li><a href="#job-${j.id}">${esc(j.name)}</a>${bar(j)}<span class="n">${figure}</span></li>`;
const barNote = "Green line: middle pay. Pale bar: the middle half of people in the job.";

// A green word that opens a search box in place.
const slot = (el, text, pick) => {
  // A span, because a real button cannot wrap onto a second line inside a sentence.
  el.innerHTML = `<span role="button" tabindex="0" aria-expanded="false">${esc(text)}</span>`;
  const button = $("[role=button]", el);
  button.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    button.click();
  });
  button.addEventListener("click", () => {
    const open = $(".finder", el);
    if (open) return open.remove();
    const box = document.createElement("span");
    box.className = "finder";
    box.dataset.label = "Search 412 jobs";
    el.append(box);
    finder(box, pick);
    button.setAttribute("aria-expanded", "true");
    $("input", box).focus();
    const away = (e) => {
      if (e.type === "keydown" ? e.key !== "Escape" : el.contains(e.target)) return;
      box.remove();
      button.setAttribute("aria-expanded", "false");
      if (e.type === "keydown") button.focus();
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", away);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", away);
  });
};
// The comma or full stop after a choice stays on its line.
const choice = (id, label, options, chosen, end = "") =>
  `<span class="slot"><select id="${id}" aria-label="${esc(label)}">${options.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(chosen) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>${end}</span>`;

const orders = {
  pay: ["highest pay", (a, b) => (b.pay ?? 0) - (a.pay ?? 0), (j) => gbp(j.pay)],
  low: ["lowest pay", (a, b) => (a.pay ?? 1e9) - (b.pay ?? 1e9), (j) => gbp(j.pay)],
  trend: ["fastest growth", (a, b) => (b.trend ?? -9) - (a.trend ?? -9), (j) => pct(j.trend)],
  people: ["most people", (a, b) => (b.jobs ?? 0) - (a.jobs ?? 0), (j) => count(j.jobs)],
  ai: ["least AI exposure", (a, b) => (a.ai ?? 999) - (b.ai ?? 999), (j) => (j.ai === null ? none : j.ai + " / 100")],
};
const wish = { floor: 0, order: "pay", need: "any" };
const floors = [0, 25000, 30000, 40000, 50000, 60000];

// "Show me jobs that pay at least £30,000, with the fastest growth first."
const browse = (el, limit) => {
  const draw = (focus) => {
    const [, sort, figure] = orders[wish.order];
    const found = jobs
      .filter((j) => (!wish.floor || (j.pay ?? 0) >= wish.floor) && (wish.need === "any" || j.need === wish.need))
      .sort(sort);
    el.innerHTML = `
      <h2>Show me ${choice("need", "Demand", [["any", "any jobs"], ["Critical", "jobs in critical demand"], ["Elevated", "jobs in elevated demand"]], wish.need)} that pay ${choice("floor", "Lowest pay", floors.map((n) => [n, n ? "at least " + gbp(n) : "any amount"]), wish.floor, ",")} with the ${choice("order", "Order", Object.entries(orders).map(([k, v]) => [k, v[0]]), wish.order)} first.</h2>
      <p style="margin-top:16px" aria-live="polite">${found.length} ${found.length === 1 ? "job" : "jobs"}</p>
      <ol class="rank" style="margin-top:12px">${found.slice(0, limit).map((j) => row(j, figure(j))).join("")}</ol>
      ${found.length > limit ? `<p style="margin-top:22px"><a class="act quiet" href="#jobs">See all ${found.length}</a></p>` : ""}
      <p class="src" style="margin-top:18px">${barNote} ${{ trend: source.trend(), people: source.jobs(), ai: source.ai() }[wish.order] ?? source.pay()} Some figures are estimated from a wider group of jobs.${wish.need === "any" ? "" : " Demand: " + source.need()}</p>`;
    for (const key of ["need", "floor", "order"])
      $("#" + key).addEventListener("change", (e) => {
        wish[key] = key === "floor" ? +e.target.value : e.target.value;
        draw(key);
      });
    if (focus) $("#" + focus).focus();
  };
  draw();
};

// The quiz is one paragraph. Every ending comes from the app's own quiz.
const openings = {
  curiosity: "With a free afternoon I would",
  challenge: "Faced with a hard problem, I",
  impact: "I would be proud to",
  team: "In a group I am",
  environment: "My ideal working day has",
  learn: "To learn something new, I",
  uncertainty: "What keeps me going is",
  industry: "The challenge I care about is",
};

const pages = {
  home() {
    const j = job[saved.about] ?? job[2134];
    main.innerHTML = `
      <h1 class="say">${plural(j.name) ? "" : an(j.name)[0].toUpperCase() + an(j.name).slice(1) + " "}<span class="slot"></span> in the UK ${
        j.pay === null
          ? "has no published pay figure."
          : `${plural(j.name) ? "earn" : "earns"} about <b>${gbp(j.pay)}</b> ${spark(j)} a year. That is more than <b>${lessPaid(j)} of ${paid.length}</b> jobs.`
      } ${growth(j)}.</h1>
      <div class="foot">
        <p class="src">${j.pay === null ? "" : source.pay(j) + " "}Growth: ${source.trend(j)}${j.past.length > 1 ? " The small line shows pay after inflation since 2007." : ""}</p>
        <div class="acts"><a class="act" href="#job-${j.id}">Read about this job</a></div>
      </div>
      <section class="more" id="browse"></section>
      <section class="more"><h2>Not sure where to begin? <a class="word" href="#quiz">Finish eight sentences</a> about yourself and see which jobs fit. Or <a class="word" href="#compare">put jobs side by side</a>.</h2></section>`;
    const name = plural(j.name) ? j.name : lower(j.name);
    slot($(".slot"), name, (id) => {
      saved.about = id;
      save();
      pages.home();
      $(".say [role=button]").focus({ preventScroll: true });
    });
    browse($("#browse"), 6);
  },

  jobs() {
    main.innerHTML = `<section class="more" style="margin-top:clamp(24px,5vh,56px)"><h1 style="font-size:clamp(42px,6.6vw,104px);letter-spacing:-.04em;line-height:1;margin-bottom:32px">Jobs</h1><span class="finder" data-label="Search 412 jobs by name" style="max-width:560px"></span></section><section class="more" id="browse" style="margin-top:40px"></section>`;
    finder($("main .finder"), (id) => (location.hash = "job-" + id));
    browse($("#browse"), 999);
  },

  job(id) {
    const j = job[id];
    if (!j) return pages.jobs();
    const part = (title, body) => `<section class="q"><h2 tabindex="-1">${title}</h2>${body}</section>`;
    const parts = [
      j.intro && part("What is the work?", `<p class="a">${esc(j.about)}</p>${list(j.days)}`),
      part(
        "What does it pay?",
        j.pay === null
          ? `<p class="a">The official survey does not publish pay for this job.</p>`
          : `<p class="a">${gbp(j.pay)} a year in the middle.${j.low && j.high ? ` Half of the people in this job earn between ${gbp(j.low)} and ${gbp(j.high)}.` : ""} ${lessPaid(j)} of ${paid.length} jobs pay less.</p>
        ${j.low && j.high ? `<div class="wide-bar" aria-hidden="true"><u></u><i style="left:${at(j.low)};right:calc(100% - ${at(j.high)})"></i><b style="left:${at(j.pay)}"></b><span class="up" style="left:clamp(34px,${at(j.pay)},100% - 34px)">${gbp(j.pay)}</span><span class="down" style="left:clamp(34px,${at(j.low)},100% - 34px)">${gbp(j.low)}</span><span class="down" style="left:clamp(34px,${at(j.high)},100% - 34px)">${gbp(j.high)}</span></div>` : ""}
        <p class="src">${source.pay(j)}</p>
        ${j.start ? `<h3>Starting out</h3><p>About ${gbp(j.start[0])} for starters and ${gbp(j.start[1])} with experience.</p><p class="src">${source.start(j)}</p>` : ""}
        ${j.past.length > 1 ? `<h3>Pay since 2007, after inflation</h3><div class="line-box"></div><p class="src">${source.past()}</p>` : ""}`,
      ),
      part(
        "Are there jobs?",
        `<p class="a">${j.jobs === null ? "The number of people in this job is not published." : `${count(j.jobs)} people work in it full-time.`} ${growth(j)}.</p><p class="src">People: ${source.jobs()}</p><p class="src">Growth: ${source.trend(j)}</p>
        ${j.need ? `<h3>Demand for workers</h3><p>${j.need === "Not in high demand" ? "Skills England does not class this job as in high demand." : `Skills England rates demand for this job as ${j.need.toLowerCase()}.`}</p><p class="src">${source.need()}</p>` : ""}`,
      ),
      part(
        "Could AI change it?",
        `<p class="a">${j.ai === null ? "No score is published for this job." : `It scores ${j.ai} out of 100 for tasks AI tools could take part in. ${jobs.filter((k) => k.ai !== null && k.ai < j.ai).length} of ${jobs.filter((k) => k.ai !== null).length} jobs score lower.`}</p><p class="src">${source.ai()}</p>`,
      ),
      j.intro
        ? part(
            "How do I get in?",
            `<p class="a">${esc(j.degree)}.</p>
        <h3>Courses to look at</h3><ul class="plain">${j.courses.map(([a, b, c]) => `<li>${link(c, b)}, ${esc(a)}</li>`).join("")}</ul><p class="src">Examples, not rankings. Check entry requirements on each site.</p>
        <h3>Skills to practise</h3>${list(j.skills)}
        <h3>Jobs close to this one</h3><ol class="rank">${j.near.map((n) => row(job[n], gbp(job[n].pay))).join("")}</ol>`,
          )
        : part("How do I get in?", `<p class="a">Avenir has study guides for ${guided.length} jobs. This one has figures only.</p>`),
    ].filter(Boolean);
    main.innerHTML = `<article class="doc"><h1>${esc(j.name)}</h1>
      <div class="toc"><ul></ul><div class="acts">${j.intro ? `<button class="act" data-plan="${j.id}">Plan this career</button>` : ""}<button class="act quiet" data-pick="${j.id}">Compare</button></div></div>
      <div>${parts.join("")}</div></article>`;
    const heads = $$(".q h2");
    $(".toc ul").innerHTML = heads.map((h, i) => `<li><button data-to="${i}">${esc(h.textContent)}</button></li>`).join("");
    $$("[data-to]").forEach((b) =>
      b.addEventListener("click", () => {
        heads[b.dataset.to].scrollIntoView();
        heads[b.dataset.to].focus({ preventScroll: true });
      }),
    );
    if ($(".line-box")) payLine($(".line-box"), [j]);
  },

  compare() {
    const picks = saved.picks.map((id) => job[id]);
    const tones = ["#007a4d", "#14211b", "#d0603a"];
    const order = [...picks].filter((j) => j.pay !== null).sort((a, b) => b.pay - a.pay);
    const line = (title, show, note) =>
      `<tr><th scope="row">${title}<p class="src">${note}</p></th>${picks.map((j) => `<td>${show(j)}</td>`).join("")}</tr>`;
    const words = (l) => (l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " or " + l.at(-1));
    main.innerHTML = `
      <h1 class="say">${picks.length ? "Should I be " + words(picks.map((j, i) => `<span class="slot" data-i="${i}"></span>`)) + "?" : "Which jobs should I compare?"}</h1>
      ${order.length > 1 ? `<div class="foot"><p style="font-size:clamp(20px,2vw,28px);line-height:1.4;max-width:32em">${esc(order[0].name)} has the highest middle pay, ${gbp(order[0].pay - order.at(-1).pay)} a year above ${esc(lower(order.at(-1).name))}.</p></div>` : ""}
      ${
        picks.length
          ? `<div class="cols" style="--n:${picks.length}"><table>
        <thead><tr><th></th>${picks.map((j, i) => `<th scope="col"><i class="dotkey" style="background:${tones[i]}"></i><a href="#job-${j.id}">${esc(j.name)}</a><button class="off" data-drop="${j.id}" aria-label="Remove ${esc(j.name)}">Remove</button></th>`).join("")}</tr></thead><tbody>
        ${line("Middle pay", (j) => gbp(j.pay), source.pay({ widePay: picks.some((j) => j.widePay) }))}
        ${line("People in the job", (j) => count(j.jobs), source.jobs())}
        ${line("Growth each year", (j) => pct(j.trend), source.trend({ wideTrend: picks.some((j) => j.wideTrend) }))}
        ${line("AI exposure", (j) => (j.ai === null ? none : j.ai + " / 100"), source.ai())}
        </tbody></table></div>
        <section class="more"><h2>Pay since 2007, after inflation</h2><div class="line-box"></div><p class="src" style="margin-top:14px">${source.past()}</p></section>`
          : ""
      }
      <section class="more">${picks.length < 3 ? `<span class="finder" data-label="Add a job to compare" style="max-width:560px"></span>` : `<p>Three jobs is the most you can compare. Remove one to add another.</p>`}</section>`;
    $$(".slot").forEach((el) => {
      const j = picks[el.dataset.i];
      slot(el, one(j.name), (id) => {
        if (saved.picks.includes(id)) return pages.compare();
        saved.picks[el.dataset.i] = id;
        save();
        pages.compare();
      });
    });
    if (picks.length) payLine($(".line-box"), picks);
    if ($(".more > .finder")) finder($(".more > .finder"), add);
  },

  quiz() {
    const show = () => {
      const best = matches();
      const told = DATA.quiz.filter((q) => saved.answers[q.id] !== undefined).length;
      $("#fit").innerHTML = told
        ? `<h2>${told < DATA.quiz.length ? "So far, these jobs fit best." : "These jobs fit your answers best."}</h2>
          <ol class="rank">${best.slice(0, 5).map(({ job: j, fit }) => `<li><a href="#job-${j.id}">${esc(j.name)}</a><span class="bar" aria-hidden="true"><i style="left:0;width:${fit}%;background:var(--leaf)"></i></span><span class="n">${fit} / 100</span></li>`).join("")}</ol>
          <p class="src" style="margin-top:16px">Interest scores compare your answers with ${guided.length} jobs that have a study guide. This is a way to explore, not a tested assessment.</p>
          <div class="acts" style="margin-top:24px"><button class="act" data-three>Compare the top three</button><button class="act quiet" data-again>Clear my answers</button></div>`
        : `<p>Pick an ending for any sentence. Matching jobs appear here.</p>`;
      $("[data-three]")?.addEventListener("click", () => {
        saved.picks = matches().slice(0, 3).map((m) => m.job.id);
        save();
        location.hash = "compare";
      });
      $("[data-again]")?.addEventListener("click", () => {
        saved.answers = {};
        save();
        pages.quiz();
        scrollTo(0, 0);
      });
    };
    main.innerHTML = `<h1 class="skip">Quiz</h1><div class="say quiz">${DATA.quiz
      .map(
        (q) =>
          `${openings[q.id]} ${choice("q-" + q.id, q.title, [["", "choose an ending"], ...q.options.map((o, i) => [i, o.text[0].toLowerCase() + o.text.slice(1)])], saved.answers[q.id] ?? "", ".")}`,
      )
      .join(" ")}</div><section class="more" id="fit" aria-live="polite"></section>`;
    $$("select").forEach((s) =>
      s.addEventListener("change", () => {
        const id = s.id.slice(2);
        if (s.value === "") delete saved.answers[id];
        else saved.answers[id] = +s.value;
        save();
        show();
      }),
    );
    show();
  },

  plan() {
    const j = job[saved.plan];
    if (!j) {
      main.innerHTML = `<h1 class="say">You have no plan yet. <a class="word" href="#jobs">Find a job</a> or <a class="word" href="#quiz">take the quiz</a>, then press Plan this career.</h1>`;
      return;
    }
    main.innerHTML = `
      <h1 class="say">My plan is to find out if I want to be <a class="word" href="#job-${j.id}">${esc(one(j.name))}</a>.</h1>
      <div class="more" style="display:grid;gap:56px;max-width:1080px;margin-top:clamp(40px,6vw,80px)">
        <section><h2 style="font-size:clamp(24px,2.4vw,34px)">First I will do these</h2><ol class="steps">${j.steps.map((s, i) => `<li><label><input type="checkbox" data-step="${j.id}.${i}" ${saved.done.includes(`${j.id}.${i}`) ? "checked" : ""}><span>${esc(s)}</span></label></li>`).join("")}</ol></section>
        <section class="q" style="padding:0"><h2>Try the work</h2><ul class="plain">${j.tries.map(([a, b, c]) => `<li>${link(c, a)}. ${esc(b)}</li>`).join("")}</ul></section>
        <section class="q" style="padding:0"><h2>Courses to look at</h2><ul class="plain">${j.courses.map(([a, b, c]) => `<li>${link(c, b)}, ${esc(a)}</li>`).join("")}</ul><p class="src">Examples, not rankings. Check dates and entry requirements on each site.</p></section>
        <div class="acts"><button class="act quiet" data-clear>Remove this plan</button></div>
      </div>`;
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

const add = (id) => {
  if (!saved.picks.includes(id)) saved.picks = [...saved.picks, id].slice(-3);
  save();
  if (location.hash === "#compare") pages.compare();
  else location.hash = "compare";
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.pick) add(b.dataset.pick);
  if (b.dataset.drop) {
    saved.picks = saved.picks.filter((id) => id !== b.dataset.drop);
    save();
    pages.compare();
    main.focus();
  }
  if (b.dataset.plan) {
    saved.plan = b.dataset.plan;
    save();
    location.hash = "plan";
  }
});
start((name, ...ids) => (Object.hasOwn(pages, name) ? pages[name] : pages.home)(...ids));
