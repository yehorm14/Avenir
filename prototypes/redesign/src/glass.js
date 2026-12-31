const main = $("main");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 760px)");
const list = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
const both = () => [job[saved.picks[0]] ?? job[2134], job[saved.picks[1]] ?? job[2422]];
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/* ---------- The optics: one small canvas that travels with the glass ---------- */

// The scene under the glass is painted flat into a texture. This bends it through a thick slab with a rounded shoulder.
const LENS = `
precision highp float;
uniform sampler2D uScene; uniform vec2 uSize, uHalf; uniform float uDpr, uRad, uDeep, uLift;
float sdf(vec2 p, float r){ vec2 q=abs(p)-uHalf+r; return min(max(q.x,q.y),0.)+length(max(q,0.))-r; }
vec3 scene(vec2 p){ return texture2D(uScene,clamp(p/uSize,0.,1.)).rgb; }
void main(){
  vec2 p=vec2(gl_FragCoord.x/uDpr,uSize.y-gl_FragCoord.y/uDpr), c=p-.5*uSize;
  float d=sdf(c,uRad), a=clamp(.5-d*uDpr,0.,1.);
  // A tight contact shadow and a wider one that grows when the glass is picked up.
  float near=exp(-max(sdf(c-vec2(0.,3.),uRad),0.)/4.), far=exp(-max(sdf(c-vec2(0.,8.+6.*uLift),uRad),0.)/(12.+5.*uLift));
  vec2 e=min(p,uSize-p); float fade=smoothstep(0.,34.,min(e.x,e.y));
  float shade=(.12*near+.15*far)*fade;
  if(a<=0.){ gl_FragColor=vec4(0.,0.,0.,shade); return; }
  vec2 h=vec2(.75,0.);
  vec2 n=vec2(sdf(c+h.xy,uRad)-sdf(c-h.xy,uRad),sdf(c+h.yx,uRad)-sdf(c-h.yx,uRad)); n/=max(length(n),1e-4);
  // The middle is a gentle magnifier. The shoulder gathers in what lies beyond the edge, so lines curl round the rim.
  float t=clamp(-d/(uRad*.92),0.,1.), q=1.-sqrt(1.-(1.-t)*(1.-t)), dome=1.-t;
  vec2 k=c/uHalf, m=normalize(k*k*k/uHalf+n*1e-4);
  vec2 base=.5*uSize+c/1.16, off=m*uDeep*(q+.22*dome*dome);
  vec3 g=vec3(scene(base+off*.86).r,scene(base+off).g,scene(base+off*1.14).b);
  float f=dot(n,vec2(-.5,-.866));
  g=mix(g,vec3(1.),.16*q*max(f,0.));
  g*=1.-.16*q*max(-f,0.);
  // Light runs along a thin line just inside the edge, brightest top left, with its echo bottom right.
  float rim=smoothstep(1.7,.4,abs(-d-1.6)), inner=smoothstep(1.6,.2,abs(-d-uRad*.2));
  g=mix(g,vec3(1.),rim*clamp(pow(max(f,0.),1.2)+.75*pow(max(-f,0.),2.)+.1,0.,1.));
  g=mix(g,vec3(1.),.5*inner*pow(max(f,0.),7.));
  g*=1.-.3*smoothstep(1.2,0.,-d);                   // a hairline so the edge also reads on white
  gl_FragColor=vec4(g*a,a+shade*(1.-a));
}`;
const ROOM = 60; // space around the glass for its shadow and its stretch
const lens = (() => {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const flat = document.createElement("canvas");
  const ink = flat.getContext("2d", { alpha: false });
  const plain = ["(prefers-reduced-transparency: reduce)", "(prefers-contrast: more)", "(forced-colors: active)"].some((q) => matchMedia(q).matches);
  const gl = plain ? null : canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  const at = {};
  const build = () => {
    const p = gl.createProgram();
    for (const [type, text] of [
      [gl.VERTEX_SHADER, "attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }"],
      [gl.FRAGMENT_SHADER, LENS],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, "a");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false;
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [["MIN_FILTER", "LINEAR"], ["MAG_FILTER", "LINEAR"], ["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"]])
      gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], gl[v]);
    for (const n of ["uSize", "uHalf", "uDpr", "uRad", "uDeep", "uLift"]) at[n] = gl.getUniformLocation(p, n);
    return true;
  };
  const self = {
    canvas,
    ok: !!gl && build(),
    size(w, h) {
      const dpr = (self.dpr = Math.min(devicePixelRatio || 1, 2.5));
      const fine = (self.fine = clamp(dpr * 1.4, 2, 3));
      self.w = Math.round(w * dpr) / dpr;
      self.h = Math.round(h * dpr) / dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = self.w + "px";
      canvas.style.height = self.h + "px";
      flat.width = Math.round(w * fine);
      flat.height = Math.round(h * fine);
    },
    draw(x, y, half, rad, deep, lift, paint) {
      canvas.style.transform = `translate3d(${x}px,${y}px,0)`;
      ink.setTransform(self.fine, 0, 0, self.fine, -x * self.fine, -y * self.fine);
      paint(ink, x, y, self.w, self.h);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, flat);
      gl.uniform2f(at.uSize, self.w, self.h);
      gl.uniform2f(at.uHalf, half[0], half[1]);
      gl.uniform1f(at.uDpr, self.dpr);
      gl.uniform1f(at.uRad, rad);
      gl.uniform1f(at.uDeep, deep);
      gl.uniform1f(at.uLift, lift);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    self.ok = false;
    strip?.measure();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    self.ok = build();
    strip?.measure();
  });
  return self;
})();

/* ---------- The strip: a row of choices with the glass resting on one ---------- */

// Choices are ordinary radio buttons, so a click, a tap, the arrow keys and screen readers work without the glass.
// A field is two boxes, orange then blue, each [left, top, right, bottom] from 0 to 1.
let strip = null;
let arrived = false;
const box = (el, f, w, h) => {
  const px = (v, size) => Math.round(clamp(v, 0, 1) * size);
  el.style.clipPath = `inset(${px(f[1], h)}px ${w - px(f[2], w)}px ${h - px(f[3], h)}px ${px(f[0], w)}px)`;
};
const FIELD = `<i class="fa"></i><i class="fb"></i>`;
const stripHtml = (label, words, more = "") =>
  `<div class="strip ${more}" role="radiogroup" aria-label="${esc(label)}" style="--n:${words.length}">${words
    .map((w, i) => `<label><input type="radio" name="strip" value="${i}">${FIELD}<span>${[].concat(w).map((t) => `<b>${esc(t)}</b>`).join("")}</span></label>`)
    .join("")}<span class="pane"></span></div>`;

const mount = ({ fields, stage, stages, index, show = () => {}, commit = () => {} }) => {
  const from = strip?.stage && stage ? strip.flow : null;
  strip?.end();
  const root = $(".strip", main);
  const pane = $(".pane", root);
  const inputs = $$("input", root);
  const labels = $$("label", root);
  const s = { x: 0, v: 0, lift: 0, liftV: 0 };
  let cells = [], words = [], hold = null, frame = 0, last = 0, seen = index, tone = [], g = {}, base = {}, quiet = 0;
  const ends = new AbortController();
  const on = (el, type, f, o) => el.addEventListener(type, f, { signal: ends.signal, ...o });
  const me = { stage, flow: from ?? stages?.[index].flat(), flowV: Array(8).fill(0) };
  const centre = (i) => cells[i].x + cells[i].w / 2;
  const nearest = (x) => cells.reduce((best, _, i) => (Math.abs(centre(i) - x) < Math.abs(centre(best) - x) ? i : best), 0);
  const see = (i) => {
    if (i === seen) return;
    seen = i;
    show(i);
  };
  const colours = () => {
    const css = getComputedStyle(root);
    tone = ["--fa", "--fb", "--rest", "--ink", "--paper"].map((n) => css.getPropertyValue(n).trim());
  };

  me.measure = () => {
    const r = root.getBoundingClientRect();
    if (!r.width) return;
    const was = g.w;
    root.classList.toggle("plain", !lens.ok);
    cells = labels.map((l) => {
      const c = l.getBoundingClientRect();
      return { x: c.left - r.left, y: c.top - r.top, w: c.width, h: c.height };
    });
    const css = getComputedStyle(root);
    const over = parseFloat(css.getPropertyValue("--over"));
    g = { w: cells[0].w + 2 * over, h: cells[0].h + 2 * over, y: cells[0].y - over, rad: parseFloat(css.getPropertyValue("--round")), deep: parseFloat(css.getPropertyValue("--deep")) };
    pane.style.cssText = `width:${g.w}px;height:${g.h}px;top:${g.y}px`;
    labels.forEach((l, i) => $$("i", l).forEach((el, k) => box(el, fields[i][k], cells[i].w, cells[i].h)));
    if (stage) {
      const b = stage.getBoundingClientRect();
      base = { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height };
    }
    words = $$("label b", root).map((el) => {
      const c = getComputedStyle(el);
      const b = el.getBoundingClientRect();
      return { text: el.textContent, font: `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`, gap: c.letterSpacing, x: b.left - r.left, mid: b.top - r.top + b.height / 2 };
    });
    colours();
    if (lens.ok) lens.size(g.w + 2 * ROOM, g.h + 2 * ROOM);
    // Text above the strip can change its height mid slide. Only a new width moves the glass.
    if (!hold && (g.w !== was || !frame)) {
      s.x = centre(seen);
      s.v = 0;
    }
    paint();
  };

  // What lies under the glass, drawn from the same numbers as the page itself.
  const scene = (c, x, y, w, h) => {
    c.fillStyle = tone[4];
    c.fillRect(x, y, w, h);
    const field = (b, f, rest) => {
      const at = (v, size) => Math.round(clamp(v, 0, 1) * size);
      if (rest) {
        c.fillStyle = tone[2];
        c.fillRect(b.x, b.y, b.w, b.h);
      }
      f.forEach((q, k) => {
        c.fillStyle = tone[k];
        const [l, t, r, d] = [at(q[0], b.w), at(q[1], b.h), at(q[2], b.w), at(q[3], b.h)];
        if (r > l && d > t) c.fillRect(b.x + l, b.y + t, r - l, d - t);
      });
    };
    if (stage) field(base, [me.flow.slice(0, 4), me.flow.slice(4)], tone[2] !== tone[4]);
    cells.forEach((b, i) => b.x < x + w && b.x + b.w > x && field(b, fields[i], true));
    c.fillStyle = tone[3];
    for (const t of words) {
      c.font = t.font;
      if ("letterSpacing" in c) c.letterSpacing = t.gap === "normal" ? "0px" : t.gap;
      const m = c.measureText(t.text);
      c.fillText(t.text, t.x, t.mid + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2);
    }
  };
  const paint = () => {
    if (stage) $$(":scope > i", stage).forEach((el, k) => box(el, me.flow.slice(k * 4, k * 4 + 4), base.w, base.h));
    const pull = Math.min(Math.abs(s.v) / 9000, 0.1);
    const w = g.w * (1 + pull * 0.9) + s.lift * 6;
    const h = g.h * (1 - pull * 0.8) + s.lift * 6;
    pane.style.transform = `translate3d(${s.x - g.w / 2}px,0,0)`;
    if (lens.ok) lens.draw(s.x - lens.w / 2, g.y + g.h / 2 - lens.h / 2, [w / 2, h / 2], Math.min(g.rad, h / 2), g.deep, s.lift, scene);
  };

  const wake = () => {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
  };
  const spring = (x, v, goal, dt, time, damp) => {
    const k = 6.2832 / time;
    v += (k * k * (goal - x) - 2 * damp * k * v) * dt;
    return [x + v * dt, v];
  };
  const tick = (now) => {
    frame = 0;
    const dt = clamp((now - last) / 1000, 0.001, 0.1);
    last = now;
    let busy = false;
    const n = Math.ceil(dt / 0.006); // small steps, so a slow screen settles in the same time
    const lift = hold?.moving ? 1 : 0;
    if (calm.matches) {
      s.lift = 0;
      s.v = 0;
      if (hold?.moving) s.x = hold.x;
      else s.x = centre(seen);
      if (stage) me.flow = stages[seen].flat();
      return paint();
    }
    if (hold?.moving) {
      // The glass is held: it stays exactly under the pointer.
      hold.off *= hold.on ? 1 : Math.exp(-dt * 16);
      const lo = centre(0), hi = centre(cells.length - 1), soft = (o) => (o * 40) / (40 + Math.abs(o));
      let x = hold.x - hold.off;
      if (x < lo) x = lo + soft(x - lo);
      if (x > hi) x = hi + soft(x - hi);
      s.v += ((x - s.x) / dt - s.v) * Math.min(1, dt * 14);
      s.x = x;
      if (Math.abs(hold.off) > 0.3 && !hold.on) busy = true;
      if (Math.abs(s.v) > 4) busy = true;
      see(nearest(x));
    } else {
      for (let i = 0; i < n; i++) [s.x, s.v] = spring(s.x, s.v, centre(seen), dt / n, 0.4, 0.8);
      if (Math.abs(s.x - centre(seen)) > 0.05 || Math.abs(s.v) > 3) busy = true;
      else [s.x, s.v] = [centre(seen), 0];
    }
    for (let i = 0; i < n; i++) [s.lift, s.liftV] = spring(s.lift, s.liftV, lift, dt / n, 0.26, 1);
    if (Math.abs(s.lift - lift) > 0.004) busy = true;
    else s.lift = lift;
    if (stage) {
      // In the hand the colours follow the glass between two figures. Let go, they run to the chosen one.
      let goal = stages[seen].flat();
      if (hold?.moving) {
        const i = clamp(cells.findIndex((_, k) => k === cells.length - 1 || centre(k + 1) > s.x), 0, cells.length - 2);
        const t = clamp((s.x - centre(i)) / (centre(i + 1) - centre(i)), 0, 1);
        goal = mix(stages[i].flat(), stages[i + 1].flat(), t * t * (3 - 2 * t));
      }
      for (let k = 0; k < 8; k++) {
        for (let i = 0; i < n; i++) [me.flow[k], me.flowV[k]] = spring(me.flow[k], me.flowV[k], goal[k], dt / n, hold?.moving ? 0.16 : 0.5, 1);
        if (Math.abs(me.flow[k] - goal[k]) > 0.0004) busy = true;
        else if (!busy) [me.flow[k], me.flowV[k]] = [goal[k], 0];
      }
    }
    paint();
    if (busy) wake();
  };
  const go = () => {
    last = performance.now() - 16;
    wake();
  };
  me.at = () => seen;
  me.choose = (i) => {
    see(i);
    inputs[i].checked = true;
    go();
  };

  on(root, "change", (e) => {
    const i = +e.target.value;
    see(i);
    go();
    commit(i);
  });
  // A press does nothing by itself. Only a sideways move picks the glass up, so a scroll that starts here stays a scroll.
  on(root, "pointerdown", (e) => {
    quiet = 0;
    if (hold || !e.isPrimary || e.button !== 0) return;
    const x = e.clientX - root.getBoundingClientRect().left;
    const grabbed = Math.abs(x - s.x) < g.w / 2;
    hold = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x, on: grabbed, off: 0, start: seen, moving: false, past: [] };
  });
  on(window, "pointermove", (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    const dx = e.clientX - hold.x0, dy = e.clientY - hold.y0;
    if (!hold.moving) {
      if (Math.abs(dx) < 5) return;
      if (e.pointerType !== "mouse" && Math.abs(dy) > Math.abs(dx)) return;
      hold.moving = true;
      root.setPointerCapture?.(e.pointerId);
      root.classList.add("held");
      hold.off = e.clientX - root.getBoundingClientRect().left - s.x; // no jump as it is picked up
      last = performance.now() - 16;
    }
    hold.x = e.clientX - root.getBoundingClientRect().left;
    hold.past.push([e.timeStamp, hold.x]);
    while (hold.past.length > 2 && e.timeStamp - hold.past[0][0] > 90) hold.past.shift();
    if (!frame) last = performance.now() - 16;
    wake();
  });
  const release = (keep, e) => {
    if (!hold || (e && e.pointerId !== hold.id)) return;
    const h = hold;
    hold = null;
    root.classList.remove("held");
    if (!h.moving) return;
    quiet = performance.now();
    if (!keep) {
      see(h.start);
      return go();
    }
    const [a, b] = [h.past[0], h.past.at(-1)];
    const speed = b && b[0] - a[0] > 8 && e.timeStamp - b[0] < 80 ? ((b[1] - a[1]) / (b[0] - a[0])) * 1000 : 0;
    s.v = clamp(speed, -4000, 4000);
    const i = nearest(h.x - h.off + speed * 0.1);
    me.choose(i);
    if (i !== h.start) commit(i);
  };
  on(window, "pointerup", (e) => release(true, e));
  on(window, "pointercancel", (e) => release(false, e));
  on(window, "blur", () => release(false));
  on(window, "keydown", (e) => e.key === "Escape" && release(false));
  // The click that a browser sends after a drag must not choose again.
  on(root, "click", (e) => {
    if (e.detail && quiet && performance.now() - quiet < 400) e.preventDefault();
    quiet = 0;
  }, { capture: true });
  on(root, "dragstart", (e) => e.preventDefault());
  on(document, "visibilitychange", go);
  const sizes = new ResizeObserver(() => me.measure());
  sizes.observe(root);
  if (stage) sizes.observe(stage);

  me.fields = (next, nextStages) => {
    fields = next;
    if (nextStages) stages = nextStages;
    labels.forEach((l, i) => $$("i", l).forEach((el, k) => box(el, fields[i][k], cells[i].w, cells[i].h)));
    go();
  };
  me.end = () => {
    ends.abort();
    sizes.disconnect();
    cancelAnimationFrame(frame);
    frame = -1;
  };
  if (lens.ok) root.append(lens.canvas);
  inputs[index].checked = true;
  strip = me;
  me.measure();
  if (from) go();
  // On the first visit the glass slides into place, which shows that it can move.
  if (!arrived && !calm.matches && cells.length > 1) {
    s.x = centre(index) + cells[0].w * (index ? -0.7 : 0.7);
    paint();
    go();
  }
  arrived = true;
  document.fonts?.ready.then(() => strip === me && me.measure());
  return me;
};

/* ---------- The contests ---------- */

// Names the finding from the two figures, so the heading is always true for the chosen pair.
const finding = (a, b, value, more, same) => {
  if (value(a) === null || value(b) === null) return "One of these figures is not published";
  if (value(a) === value(b)) return same;
  return more(value(a) > value(b) ? a : b, Math.abs(value(a) - value(b)));
};
const flip = (f) => f.map(([l, t, r, b]) => [1 - b, l, 1 - t, r]);
const gone = (left) => (left ? [0, 1, 0.5, 1] : [0.5, 1, 1, 1]);
// Pay and people: the two colours meet at the ratio of the two figures.
const ratio = (a, b) => {
  if (a === null || b === null) return [a === null ? gone(1) : [0, 0, 0.5, 1], b === null ? gone(0) : [0.5, 0, 1, 1]];
  const at = a + b > 0 ? a / (a + b) : 0.5;
  return [[0, 0, at, 1], [at, 0, 1, 1]];
};
// Growth and AI: each colour rises from the same line. Below the line means slower than the typical job.
const rise = (a, b, top, low) => {
  const y = (v) => (top - v) / (top - low || 1);
  const one = (v, left) => (v === null ? gone(left) : [left ? 0 : 0.5, Math.min(y(v), y(0)), left ? 0.5 : 1, Math.max(y(v), y(0))]);
  return [one(a, 1), one(b, 0)];
};
const topics = [
  {
    word: "Pay", get: (j) => j.pay, text: (j) => gbp(j.pay), cap: "middle yearly pay", order: "Highest pay first",
    find: (a, b) => finding(a, b, (j) => j.pay, (j, by) => `Middle pay is ${gbp(by)} higher for ${esc(one(j.name))}`, "Middle pay is the same"),
    alone: "Pay is higher than in", least: "No other job has lower pay",
    note: "The two colours meet in the same ratio as the two figures.",
    from: (a, b) => source.pay({ widePay: a.widePay || b?.widePay }),
    field: (a, b) => ratio(a.pay, b.pay),
  },
  {
    word: "People", get: (j) => j.jobs, text: (j) => count(j.jobs), cap: "people in the job", order: "Most people first",
    find: (a, b) => finding(a, b, (j) => j.jobs, (j) => `More people work as ${esc(one(j.name))}`, "The same number of people do each job"),
    alone: "More people do this than", least: "No other job has fewer people",
    note: "The two colours meet in the same ratio as the two figures.",
    from: () => source.jobs(),
    field: (a, b) => ratio(a.jobs, b.jobs),
  },
  {
    word: "Growth", get: (j) => j.trend, text: (j) => pct(j.trend), cap: "a year, against the typical job", order: "Fastest growth first",
    find: (a, b) => finding(a, b, (j) => j.trend, (j) => `Growth was faster for ${esc(one(j.name))}`, "Both jobs grew at the same speed"),
    alone: "Growth was faster than in", least: "No other job grew more slowly",
    note: "Each colour starts at the typical job and grows with the figure. Below zero it runs the other way.",
    from: (a, b) => source.trend({ wideTrend: a.wideTrend || b?.wideTrend }),
    field: (a, b) => {
      const all = [0, a.trend ?? 0, b.trend ?? 0];
      return rise(a.trend, b.trend, Math.max(...all), Math.min(...all));
    },
  },
  {
    word: "AI", get: (j) => j.ai, text: (j) => (j.ai === null ? none : String(j.ai)), cap: "AI exposure, out of 100", order: "Most open to AI first",
    find: (a, b) => finding(a, b, (j) => j.ai, (j) => `AI could touch more of the work for ${esc(one(j.name))}`, "AI could touch the same share of both jobs"),
    alone: "AI could touch more of this work than in", least: "No other job is less open to AI",
    note: "Each colour fills up to its score out of 100. It is not the chance of losing the job.",
    from: () => source.ai(),
    field: (a, b) => rise(a.ai, b.ai, 100, 0),
  },
];
let topic = 0;
// On a phone the two jobs are stacked, so the same drawing is turned on its side.
const turned = (f) => (narrow.matches ? flip(f) : f);
const figure = (text) => `<span class="num ${text === none ? "text" : ""}">${text}</span>`;
const swapIn = (el, html) => {
  el.innerHTML = html;
  if (!calm.matches) el.animate([{ opacity: 0.2, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
};

// Two jobs on a stage. Used by the home page and by the quiz result.
const contest = (a, b, set, index, side, after) => {
  main.innerHTML = `
    <h1 class="hide">${esc(a.name)} or ${esc(b.name)}</h1>
    <section class="stage duel" aria-label="The two jobs">${FIELD}
      <div class="sides swap">${[a, b].map((j, i) => `<div class="side"><h2><a href="#job-${j.id}">${esc(j.name)}</a></h2>${side(i)}<div class="fig"></div></div>`).join("")}</div>
    </section>
    ${stripHtml("What to compare", set.map((t) => t.word))}
    <section class="lead" aria-live="polite"><h2></h2><div><p class="note"></p><p class="src"></p></div></section>
    ${after}`;
  const figs = $$(".fig", main);
  const fill = (i, still) => {
    const t = set[i];
    [a, b].forEach((j, k) => {
      const html = `${figure(t.text(j))}<p>${t.cap}</p>`;
      still ? (figs[k].innerHTML = html) : swapIn(figs[k], html);
    });
    $(".lead h2").innerHTML = t.find(a, b);
    $(".lead .note").textContent = t.get(a) === null || t.get(b) === null ? "A side with no published figure is left empty." : t.note;
    $(".lead .src").innerHTML = t.from(a, b);
  };
  fill(index, true);
  const fields = () => set.map((t) => turned(t.field(a, b)));
  mount({ fields: fields(), stages: fields(), stage: $(".stage"), index, show: fill, commit: (i) => (topic = topics.indexOf(set[i])) });
  strip.turn = () => {
    const f = fields();
    strip.flow = f[strip.at()].flat();
    strip.fields(f, f);
  };
};
narrow.addEventListener("change", () => strip?.turn?.());

/* ---------- Pages ---------- */

const payBars = (list) => {
  const top = Math.ceil(Math.max(...list.map((j) => j.high ?? j.pay ?? 0), 40000) / 0.8 / 20000) * 20000;
  const at = (n) => (100 * n) / top + "%";
  const bar = ([j, tone]) =>
    j.low && j.high
      ? `<div class="bar"><i class="${tone}" style="left:${at(j.low)};width:${at(j.high - j.low)}"></i><b style="left:${at(j.pay)}"></b><span class="low" style="left:${at(j.low)}">${gbp(j.low)}</span><span class="far" style="left:${at(j.high)}">${gbp(j.high)}</span><span class="mid" style="left:${at(j.pay)}">${gbp(j.pay)}</span></div>`
      : `<div class="bar none"><p>${esc(j.name)}: range not published</p></div>`;
  const step = top > 160000 ? 50000 : top > 100000 ? 40000 : 20000;
  const ticks = [];
  for (let n = 0; n <= top; n += step) ticks.push(`<span style="left:${at(n)}">${gbpK(n)}</span>`);
  return `<div class="ranges">${list.map((j, i) => bar([j, i || j.tone ? "yours" : "mine"])).join("")}<div class="ticks" aria-hidden="true">${ticks.join("")}</div></div>`;
};
const wide = (a, b) => source.pay({ widePay: a.widePay || b?.widePay });

const pages = {
  home() {
    const [a, b] = both();
    const study = (j) =>
      j.intro
        ? `<p>${esc(j.degree)}.</p>${j.start ? `<p>Starter pay is about ${gbp(j.start[0])}.</p><p class="src">${source.start(j)}</p>` : ""}<button class="act" data-plan="${j.id}">Plan this career</button>`
        : `<p>No study guide yet.</p><a class="act" href="#job-${j.id}">See the figures</a>`;
    contest(a, b, topics, topic, (i) => `<span class="finder" data-label="${i ? "Change second job" : "Change first job"}"></span>`, `
      <section class="part">
        <h2>Half the people in each job earn between these figures</h2>
        ${payBars([a, b])}
        <p class="src">The black line is the middle person. ${wide(a, b)}</p>
      </section>
      <section class="part">
        <h2>Pay since 2007, after inflation</h2>
        <div class="line-box"></div>
        <p class="src">${source.past()}</p>
      </section>
      <section class="twin">
        <h2>What you would do all day</h2>
        <div class="two">${[a, b].map((j) => `<div><h3>${esc(j.name)}</h3>${j.intro ? list(j.days) : `<p>Avenir has figures for this job but no study guide yet.</p>`}</div>`).join("")}</div>
        <h2>What to study first</h2>
        <div class="two">${[a, b].map((j) => `<div><h3>${esc(j.name)}</h3>${study(j)}</div>`).join("")}</div>
      </section>
      <section class="last"><h2>Not sure which two to compare?</h2><a class="act" href="#quiz">Take the quiz</a></section>`);
    if (a.past.length || b.past.length) payLine($(".line-box"), [a, b]);
    else $(".line-box").outerHTML = "<p>No pay history is published for these jobs.</p>";
    $$(".swap .finder").forEach((el, i) => finder(el, (id) => {
      put(id, i);
      $$(".side h2 a")[i].focus({ preventScroll: true });
    }));
  },

  jobs() {
    const [a, b] = both();
    main.innerHTML = `
      <div class="top"><h1>All ${jobs.length} jobs</h1><span class="finder" data-label="Find a job"></span></div>
      ${stripHtml("Order the list by", topics.map((t) => t.word), "low")}
      <div class="under"><p class="say" aria-live="polite"></p><a class="act" href="#home">Compare my two jobs</a></div>
      <ul class="all"></ul>
      <p class="src pad"></p>`;
    const fill = (i) => {
      const t = topics[i];
      const value = (j) => t.get(j) ?? -Infinity;
      $(".say").textContent = `${t.order}. Put one job on the orange side and one on the blue side.`;
      $(".all").innerHTML = [...jobs]
        .sort((x, y) => value(y) - value(x) || x.name.localeCompare(y.name))
        .map((j) => `<li><a href="#job-${j.id}">${esc(j.name)}</a><span>${t.text(j)}</span><div>${[0, 1].map((k) => `<button data-put="${j.id}" data-side="${k}" aria-pressed="${saved.picks[k] === j.id}" aria-label="Put ${esc(j.name)} on the ${k ? "blue" : "orange"} side"></button>`).join("")}</div></li>`)
        .join("");
      $(".src.pad").innerHTML = `${t.from({})} Some figures are estimated from a wider group of jobs. Open a job to check.`;
    };
    fill(topic);
    mount({ fields: topics.map((t) => t.field(a, b)), index: topic, commit: (i) => fill((topic = i)) });
    finder($(".top .finder"), (id) => (location.hash = "job-" + id));
  },

  job(id) {
    const j = job[id];
    if (!j) return pages.jobs();
    const side = saved.picks[1] === id ? 1 : 0;
    // One job against all the others: the colour covers the share of other jobs with a lower figure.
    const rank = topics.map((t) => {
      const others = jobs.filter((o) => o !== j && t.get(o) !== null);
      return t.get(j) === null ? null : [others.filter((o) => t.get(o) < t.get(j)).length, others.length];
    });
    const fields = rank.map((r) => (r ? [[0, 0, r[0] / r[1], 1], [1, 0, 1, 1]] : [[0, 0, 0, 1], [1, 0, 1, 1]]));
    const said = (i) => {
      if (!rank[i]) return "This figure is not published";
      const [low, all] = rank[i];
      return low ? `${topics[i].alone} ${low === all ? `all ${all}` : `${low} of ${all}`} other jobs` : topics[i].least;
    };
    main.innerHTML = `
      <section class="stage solo-stage ${side ? "blue" : ""}">${FIELD}<h1>${esc(j.name)}</h1><div class="fig"></div></section>
      ${stripHtml("Which figure to show", topics.map((t) => [t.word, ...(t.text(j) === none ? ["Not", "published"] : [t.text(j)])]), "facts " + (side ? "blue" : ""))}
      <section class="lead" ><div aria-live="polite"><h2></h2><p class="note"></p><p class="src"></p></div>
        <div><p>${esc(j.intro ?? "Avenir has figures for this job but no study guide yet.")}</p>
        <div class="acts">${j.intro ? `<button class="act" data-plan="${j.id}">Plan this career</button>` : ""}<a class="act quiet" href="#home" data-against>Compare this job</a></div></div></section>
      ${j.low && j.high ? `<section class="part"><h2>Half earn between ${gbp(j.low)} and ${gbp(j.high)}</h2>${payBars([{ ...j, tone: side }])}<p class="src">The black line is the middle person. ${source.pay(j)}</p></section>` : ""}
      ${j.past.length ? `<section class="part"><h2>Pay since 2007, after inflation</h2><div class="line-box"></div><p class="src">${source.past()}</p></section>` : ""}
      ${j.intro ? `<section class="guide">
        <div><h2>What you would do</h2>${list(j.days)}</div>
        <div><h2>Skills to practise</h2>${list(j.skills)}</div>
        <div><h2>Courses to look at</h2><ul>${j.courses.map(([a, b, c]) => `<li>${link(c, b)}, ${esc(a)}</li>`).join("")}</ul></div>
        <div><h2>Close to this job</h2><ul>${j.near.map((n) => `<li><a href="#job-${n}">${esc(job[n].name)}</a>, ${gbp(job[n].pay)}</li>`).join("")}</ul></div>
      </section>` : ""}`;
    const fill = (i, still) => {
      const html = `${figure(topics[i].text(j))}<p>${topics[i].cap}</p>`;
      still === true ? ($(".fig").innerHTML = html) : swapIn($(".fig"), html);
      $(".lead h2").textContent = said(i);
      $(".note").textContent = rank[i] ? "The colour covers the share of other jobs with a lower figure." : "";
      $(".src").innerHTML = topics[i].from(j);
    };
    fill(topic, true);
    mount({ fields, stages: fields, stage: $(".stage"), index: topic, show: fill, commit: (i) => (topic = i) });
    if (j.past.length) payLine($(".line-box"), side ? [{ past: [], name: "" }, j] : [j]);
    // Keep this job on its own side and leave the other side as it was.
    $("[data-against]").addEventListener("click", () => {
      saved.picks[side] = j.id;
      save();
    });
  },

  quiz(at) {
    const total = DATA.quiz.length;
    const step = clamp(+at || 0, 0, total);
    if (step === total && interests().length) return pages.result();
    const now = Math.min(step, total - 1);
    const fields = () => DATA.quiz.map((q) => (saved.answers[q.id] === undefined ? [[0, 0, 0, 1], [0, 0, 1, 1]] : [[0, 0, 1, 1], [1, 0, 1, 1]]));
    const fill = (i) => {
      const q = DATA.quiz[i];
      $(".ask h1").textContent = q.title;
      $(".ask p").textContent = `Question ${i + 1} of ${total}. This is a way to explore, not a tested assessment.`;
      $(".opts").innerHTML = q.options.map((o, k) => `<button data-answer="${k}" aria-pressed="${saved.answers[q.id] === k}"><b>${esc(o.text)}</b>${esc(o.detail)}</button>`).join("");
      $$("[data-answer]").forEach((b) => b.addEventListener("click", () => {
        saved.answers[q.id] = +b.dataset.answer;
        save();
        location.hash = "quiz-" + (i + 1);
      }));
    };
    // The next question arrives on the same stage, so the glass can slide to it.
    if ($(".ask", main) && strip) {
      strip.fields(fields());
      return strip.choose(now);
    }
    main.innerHTML = `<section class="stage ask">${FIELD}<div><h1></h1><p></p></div><div class="opts"></div></section>
      ${stripHtml("Question", DATA.quiz.map((_, i) => String(i + 1)), "low many")}
      <p class="pad key">Slide the glass to go back to a question. Orange questions are answered.</p>`;
    fill(now);
    const half = narrow.matches ? null : [[0, 0, 0.5, 1], [0.5, 0, 1, 1]];
    mount({ fields: fields(), stage: half && $(".stage"), stages: half && DATA.quiz.map(() => half), index: now, show: fill, commit: (i) => history.replaceState(null, "", "#quiz-" + i) });
  },

  result() {
    const best = matches();
    const [a, b] = best;
    const fit = new Map(best.map((m) => [m.job, m.fit]));
    const match = {
      word: "Match", get: (j) => fit.get(j), text: (j) => String(fit.get(j)), cap: "interest score out of 100",
      find: () => "These two fit your answers best",
      note: `Avenir compared your answers with ${guided.length} jobs that have a study guide.`,
      from: () => "Each colour fills up to its score. The score is about interests only, not ability.",
      field: () => rise(a.fit, b.fit, 100, 0),
    };
    contest(a.job, b.job, [match, ...topics], 0, () => "", `
      <div class="under"><div class="acts"><button class="act" data-duel>Compare these two</button><button class="act quiet" data-again>Start again</button></div></div>
      <section class="part"><h2>Other jobs that fit</h2></section>
      <ul class="all">${best.slice(2, 7).map(({ job: j, fit }) => `<li><a href="#job-${j.id}">${esc(j.name)}</a><span>${fit} out of 100</span></li>`).join("")}</ul>`);
    topic = Math.max(0, topic);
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
      main.innerHTML = `<section class="stage empty"><i class="fa"></i><i class="fb"></i><h1>No plan yet</h1><div><p>Open a job and press Plan this career. Your plan then shows what to do first.</p><div class="acts"><a class="act" href="#home">Compare two jobs</a><a class="act quiet" href="#jobs">See all jobs</a></div></div></section>`;
      return;
    }
    const total = j.steps.length;
    const key = (i) => `${j.id}.${i}`;
    const done = (i) => saved.done.includes(key(i));
    const fields = () => j.steps.map((_, i) => (done(i) ? [[0, 0, 1, 1], [1, 0, 1, 1]] : [[0, 0, 0, 1], [0, 0, 1, 1]]));
    // The orange takes over the stage as steps are finished.
    const stages = () => {
      const at = j.steps.filter((_, i) => done(i)).length / total;
      return j.steps.map(() => [[0, 0, at, 1], [at, 0, 1, 1]]);
    };
    const tally = () => ($(".tally").textContent = `${j.steps.filter((_, i) => done(i)).length} of ${total} done. Your plan is saved in this browser only.`);
    main.innerHTML = `
      <section class="stage todo">${FIELD}<h1>${esc(j.name)}</h1><div class="steps"></div></section>
      ${stripHtml("Step", j.steps.map((_, i) => `Step ${i + 1}`), "low")}
      <p class="pad key"><span class="tally"></span> Orange is done, blue is still to do.</p>
      <section class="guide">
        <div><h2>Try the work</h2><ul>${j.tries.map(([a, b, c]) => `<li>${link(c, a)}<br>${esc(b)}</li>`).join("")}</ul></div>
        <div><h2>Courses to look at</h2><ul>${j.courses.map(([a, b, c]) => `<li>${link(c, b)}, ${esc(a)}</li>`).join("")}</ul><p class="src">Examples, not rankings. Check dates and entry requirements on each site.</p></div>
      </section>
      <div class="under"><div class="acts"><a class="act quiet" href="#job-${j.id}">See the figures</a><button class="act quiet" data-clear>Remove this plan</button></div></div>`;
    const fill = (i, still) => {
      const html = `<p>${esc(j.steps[i])}</p><label><input type="checkbox" data-step="${key(i)}" ${done(i) ? "checked" : ""}>I have done this</label>`;
      still === true ? ($(".steps").innerHTML = html) : swapIn($(".steps"), html);
      $("[data-step]").addEventListener("change", (e) => {
        saved.done = saved.done.filter((d) => d !== key(i));
        if (e.target.checked) saved.done.push(key(i));
        save();
        tally();
        strip.fields(fields(), stages());
      });
    };
    const first = clamp(saved.step ?? 0, 0, total - 1);
    fill(first, true);
    tally();
    mount({
      fields: fields(), stage: $(".stage"), stages: stages(), index: first, show: fill,
      commit: (i) => {
        saved.step = i; // open the plan where it was left
        save();
      },
    });
    $("[data-clear]").addEventListener("click", () => {
      saved.plan = null;
      save();
      pages.plan();
      main.focus();
    });
  },
};

// A job can only be on one side. Choosing the other side's job swaps them.
const put = (id, side) => {
  const next = both().map((j) => j.id);
  if (next[1 - side] === id) next.reverse();
  else next[side] = id;
  saved.picks = next;
  save();
  if (["", "#home"].includes(location.hash)) {
    const y = scrollY;
    pages.home();
    scrollTo(0, y);
  } else {
    $$("[data-put]").forEach((b) => b.setAttribute("aria-pressed", next[b.dataset.side] === b.dataset.put));
    const [a, b] = both();
    strip?.fields(topics.map((t) => t.field(a, b)));
  }
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b?.dataset.put) put(b.dataset.put, +b.dataset.side);
  if (b?.dataset.plan) {
    if (saved.plan !== b.dataset.plan) saved.step = 0;
    saved.plan = b.dataset.plan;
    save();
    location.hash = "plan";
  }
});
start((name, ...ids) => (Object.hasOwn(pages, name) ? pages[name] : pages.home)(...ids));
