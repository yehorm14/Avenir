// THE FLOOR. Every arrangement below is worked out in screen pixels, then placed on a
// real floor, so the pieces, the labels and the flat fallback always agree.
const GROUND = "#ececea"; // Page and floor share this colour, so the scene has no edge.
const TILT = 0.66; // How far the camera looks down, in radians.
const [SIN, COS] = [Math.sin(TILT), Math.cos(TILT)];
const TALL = 1.2; // Height of a piece. It is one unit wide.
const GAP = 1.09; // Space each piece takes in a tidy row.
const ROW = 1.24; // Space from one row to the next.
const query = new URLSearchParams(location.search);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches || query.has("settled");
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mini = (v, a, b) => (v.mini ? a : b); // The small pictures have no labels to leave room for.
const pieces = (j) => (j?.jobs == null ? 0 : Math.round(j.jobs / 1000));

// A long lens. s is the size of one unit in pixels at the centre of the picture.
const lens = (W, H, s) => {
  const F = 14 * Math.max(W, H, 700);
  const D = F / s;
  return {
    F,
    D,
    at(x, y, z) {
      const deep = D - y * SIN - z * COS;
      return [W / 2 + (F * x) / deep, H / 2 - (F * (y * COS - z * SIN)) / deep, deep];
    },
    floor(px, py) {
      const [a, b] = [(px - W / 2) / F, (H / 2 - py) / F];
      const t = (D * SIN) / (SIN - b * COS);
      return [a * t, D * COS + t * (-COS - b * SIN)];
    },
  };
};

// Rows of pieces between two screen edges, with the front row on the line `front`.
const block = (cam, n, left, right, front, cols, flip = false) => {
  const out = [];
  const [x0, z] = cam.floor(left, front);
  const x1 = cam.floor(right, front)[0];
  const wide = (x1 - x0) / cols;
  for (let k = 0; k < n; k++) {
    const c = k % cols;
    const r = Math.floor(k / cols);
    out.push([x0 + ((flip ? cols - 1 - c : c) + 0.5) * wide, z - 0.5 - r * ROW]);
  }
  return out;
};
// A standing crowd: an oval, packed from the middle out, so its area is the number of people.
const oval = (n, stretch) => {
  const spots = [];
  const far = Math.ceil(Math.sqrt(n) * 1.5) + 2;
  for (let i = -far; i <= far; i++)
    for (let k = -far; k <= far; k++) {
      const x = (i + (k & 1) / 2) * 1.24;
      const z = k * 1.08;
      spots.push([x, z, x * x * stretch + (z * z) / stretch]);
    }
  return spots.sort((a, b) => a[2] - b[2]).slice(0, n)
    .map(([x, z], i) => [x + 0.15 * Math.sin(i * 7.3), z + 0.13 * Math.sin(i * 4.1)]);
};
const away = (n, side, v, s) =>
  Array.from({ length: n }, (_, i) => [side * (v.W / 2 / s + 3 + (i % 9)), ((i * 0.7) % 14) - 4]);

// Each arrangement returns the scale s, a spot for every piece, and where its labels go.
const arrange = {
  // Two crowds, each on its own half.
  people(v, [a, b], d) {
    const { r } = v;
    const both = d[0] && d[1];
    const half = both ? r.w / 2 : r.w;
    const most = Math.max(a, b, 1);
    const stretch = clamp((half * 0.86) / (r.h / SIN), 0.58, 1.7);
    const R = Math.sqrt((most * 1.34) / Math.PI);
    const s = Math.min(
      (half * 0.95) / (2 * R * Math.sqrt(stretch) + 1.4),
      r.h / (2 * (R / Math.sqrt(stretch)) * SIN + 2.4),
      v.W < 600 ? 34 : 54,
    );
    const cam = lens(v.W, v.H, s);
    const spots = [a, b].map((n, i) => {
      const [x, z] = cam.floor(both ? r.x + r.w * (i ? 0.75 : 0.25) : r.x + r.w / 2, r.y + r.h / 2 + s * 0.35);
      return oval(n, 1 / stretch).map((p) => [p[0] + x, p[1] + z]);
    });
    return { s, spots };
  },

  // The middle half of each crowd, spread between the published pay figures.
  pay(v, n, d) {
    const { r } = v;
    const small = v.W < 600;
    const edge = mini(v, 4, small ? 66 : 108);
    const known = d.filter((j) => j && j.pay !== null);
    const lows = known.map((j) => j.low ?? j.pay);
    const highs = known.map((j) => j.high ?? j.pay);
    let [lo, hi] = [Math.min(...lows, 90000), Math.max(...highs, 0)];
    if (hi - lo < 12000) [lo, hi] = [lo - 6000, hi + 6000];
    const x = (pay) => r.x + edge + ((pay - lo) / (hi - lo)) * (r.w - 2 * edge);
    const [label, axis] = mini(v, [0, 0], [small ? 26 : 34, 34]);
    const lanes = d.map((j, i) => {
      if (!j || j.pay === null) return { n: 0, skip: !j };
      const range = j.low && j.high;
      const inside = range ? Math.max(n[i] ? 1 : 0, Math.round(n[i] / 2)) : n[i];
      return { j, range, n: inside, under: Math.ceil(inside / 2), l: range && x(j.low), m: x(j.pay), h: range && x(j.high) };
    });
    let s = small ? 22 : 40;
    let rows;
    for (; s > 3; s -= 0.25) {
      const wide = (px) => Math.max(1, Math.floor((px - s * 0.3) / (s * 1.04)));
      rows = lanes.map((l) => {
        if (!l.n) return 0;
        if (!l.range) return Math.ceil(l.n / (l.cols = Math.max(1, Math.ceil(Math.sqrt(l.n)))));
        l.left = Math.min(l.under, wide(l.m - l.l));
        l.right = Math.min(l.n - l.under, wide(l.h - l.m)) || 1;
        return Math.ceil(Math.max(l.under / l.left, (l.n - l.under) / l.right));
      });
      const need = rows.reduce((t, k, i) => t + (lanes[i].skip ? 0 : (k ? k * ROW * s * SIN + TALL * s * COS : mini(v, 0, 34)) + label + mini(v, 5, 12)), axis);
      if (need <= r.h) {
        rows.spare = Math.min(40, (r.h - need) / d.length);
        break;
      }
    }
    const cam = lens(v.W, v.H, s);
    const labels = [];
    let y = r.y;
    const spots = lanes.map((l, i) => {
      if (l.skip) return [];
      const deep = rows[i] ? rows[i] * ROW * s * SIN + TALL * s * COS : 34;
      y += deep + rows.spare * 0.6;
      const front = y;
      y += label + mini(v, 5, 12) + rows.spare * 0.4;
      labels.push({ ...l, front, deep });
      const side = i ? 1 : -1;
      if (!l.n) return away(n[i], side, v, s);
      if (!l.range) return block(cam, l.n, l.m - (l.cols * s * GAP) / 2, l.m + (l.cols * s * GAP) / 2, front, l.cols);
      const aisle = Math.min(s * 0.16, 5) + 1;
      return [
        ...block(cam, l.under, l.l, l.m - aisle, front, l.left, true),
        ...block(cam, l.n - l.under, l.m + aisle, l.h, front, l.right),
        // A quarter earn less and step out to the left. A quarter earn more and step out to the right.
        ...away(Math.floor((n[i] - l.n) / 2), -1, v, s),
        ...away(Math.ceil((n[i] - l.n) / 2), 1, v, s),
      ];
    });
    return { s, spots, labels, x, lo, hi, axis: r.y + r.h - axis };
  },

  // Both front rows start on the line. Faster growth steps forward.
  growth(v, n, d) {
    const { r } = v;
    const small = v.W < 600;
    const known = d.map((j) => j?.trend ?? 0);
    const [lo, hi] = [Math.min(0, ...known), Math.max(0, ...known)];
    const label = mini(v, 3, small ? 46 : 54);
    const alone = d.some((j) => !j);
    const travel = r.h * 0.34;
    const per = travel / Math.max(hi - lo, 0.04);
    const line = r.y + r.h - label - hi * per;
    const room = line + lo * per - r.y;
    const half = r.w * (small ? 0.37 : 0.4);
    let s = small ? 26 : 40;
    const cols = (k) => Math.max(1, Math.min(k, Math.floor(half / (s * GAP))));
    while (s > 3 && Math.max(...n.map((k) => Math.ceil(k / cols(k)))) * ROW * s * SIN + TALL * s * COS > room) s -= 0.25;
    const cam = lens(v.W, v.H, s);
    const labels = [];
    const spots = n.map((k, i) => {
      const mid = r.x + r.w * (alone ? 0.5 : small ? (i ? 0.81 : 0.19) : i ? 0.76 : 0.24);
      const c = cols(Math.max(k, 1));
      const wide = k ? c * s * GAP : 120;
      const front = line + known[i] * per;
      labels.push({ mid, wide, front, skip: !d[i] });
      if (d[i]?.trend == null) return away(k, i ? 1 : -1, v, s);
      return block(cam, k, mid - wide / 2, mid + wide / 2, front, c);
    });
    return { s, spots, labels, line, floorLine: cam.floor(v.W / 2, line)[1] };
  },

  // Each crowd stands on a block. The block is as tall as the score.
  ai(v, n, d) {
    const { r } = v;
    const small = v.W < 600;
    const alone = d.some((j) => !j);
    const top = r.h * 0.5; // A score of 100, in pixels.
    const room = r.h - top - 14;
    const wide = r.w * (small ? 0.38 : 0.4);
    let s = small ? 24 : 38;
    const cols = (k) => Math.max(1, Math.floor(wide / (s * GAP) - 0.8));
    const rows = () => Math.max(1, ...n.map((k) => Math.ceil(k / cols(k))));
    while (s > 3 && (rows() * ROW + 1) * s * SIN + TALL * s * COS > room) s -= 0.25;
    const cam = lens(v.W, v.H, s);
    const front = r.y + r.h - 12;
    const deep = rows() * ROW + 1;
    const [, z] = cam.floor(v.W / 2, front);
    const labels = [];
    const plinths = [];
    const spots = n.map((k, i) => {
      const mid = r.x + (alone ? r.w / 2 : i ? r.w - wide / 2 : wide / 2);
      const [x0, x1] = [cam.floor(mid - wide / 2, front)[0], cam.floor(mid + wide / 2, front)[0]];
      const score = d[i]?.ai ?? null;
      // Height in units that fills the wanted number of pixels at the front of the block.
      const want = ((score ?? 0) / 100) * top;
      let h = want / (s * COS);
      for (let t = 0; t < 4; t++) h *= want ? want / (front - cam.at(0, h, z)[1]) : 0;
      plinths.push({ x0, x1, z0: z - deep, z1: z, h });
      labels.push({ mid, wide, y: front - want, score });
      if (score === null) return away(k, i ? 1 : -1, v, s);
      const c = Math.min(cols(k), Math.max(1, k));
      const half = (c * GAP) / 2;
      const spare = (rows() - Math.ceil(k / c)) / 2;
      return Array.from({ length: k }, (_, q) => [(x0 + x1) / 2 - half + ((q % c) + 0.5) * GAP, z - 1 - (Math.floor(q / c) + spare) * ROW]);
    });
    return { s, spots, plinths, labels, front, top };
  },

  // A crowd at the back and one dark piece that walks towards it.
  plan(v, n, d, done) {
    const { r } = v;
    const k = n[0] || n[1];
    const side = n[0] ? 0 : 1;
    const track = r.h * 0.42;
    const upper = r.h - track;
    const stretch = clamp((r.w * 0.9) / (upper / SIN), 0.6, 2.6);
    const R = Math.sqrt((Math.max(k, 1) * 1.34) / Math.PI);
    const s = Math.min((r.w * 0.94) / (2 * R * Math.sqrt(stretch) + 1.4), upper / (2 * (R / Math.sqrt(stretch)) * SIN + 2.2), v.W < 600 ? 34 : 50);
    const cam = lens(v.W, v.H, s);
    const [x, z] = cam.floor(r.x + r.w / 2, r.y + upper / 2 + s * 0.3);
    const crowd = oval(k, 1 / stretch).map((p) => [p[0] + x, p[1] + z]);
    const near = (k ? Math.max(...crowd.filter((p) => Math.abs(p[0] - x) < 1).map((p) => p[1])) : z) + 1.25;
    const far = cam.floor(v.W / 2, r.y + r.h - 12 - s * 0.3)[1];
    return { s, spots: side ? [[], crowd] : [crowd, []], you: [x, far + (near - far) * done] };
  },
};

/* The picture: soft daylight from the left, one matt material, real shadows. */
const paint = (() => {
  const canvas = document.createElement("canvas");
  canvas.className = "scene";
  canvas.setAttribute("aria-hidden", "true");
  let gl = query.has("flat") ? null : canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return { canvas, flat: true };

  const LIGHT = [-0.56, 0.7, 0.44];
  const NOTE = "#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n";
  const place = `
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 iA;layout(location=3) in vec4 iB;
uniform mat4 uView;uniform mat4 uSun;uniform int uBox;uniform vec4 uRect;uniform float uHigh;
vec3 P,N;
void put(){
  if(uBox==1){ vec3 half3=vec3((uRect.y-uRect.x)*.5,uHigh*.5,(uRect.w-uRect.z)*.5);
    vec3 c=vec3((uRect.x+uRect.y)*.5,uHigh*.5,(uRect.z+uRect.w)*.5); float r=min(.16,uHigh*.4);
    P=c+iA.xyz*0.+aN*(half3-r)+aP*r; N=aP; return; }
  float a=length(iB.xy); vec3 k=a>1e-4?vec3(iB.y,0.,-iB.x)/a:vec3(0.,0.,1.);
  float c=cos(a),s=sin(a);
  P=aP*c+cross(k,aP)*s+k*dot(k,aP)*(1.-c); N=aN*c+cross(k,aN)*s+k*dot(k,aN)*(1.-c);
  P+=iA.xyz; P.y+=s*.44;
}`;
  const make = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, NOTE + text);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--; ) {
      const { name } = gl.getActiveUniform(p, i);
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  };
  const light = `
uniform sampler2DShadow uShade;uniform sampler2D uDepth;uniform sampler2D uNear;
uniform vec4 uArea;uniform vec3 uL;uniform float uTexel;uniform vec4 uBase[2];uniform vec2 uBaseH;
const vec2 D[12]=vec2[](vec2(-.33,-.41),vec2(-.84,-.07),vec2(-.70,.46),vec2(-.20,.62),vec2(.96,-.19),vec2(.47,-.48),vec2(.52,.77),vec2(.19,-.89),vec2(.51,.06),vec2(.90,.41),vec2(-.32,-.93),vec2(.05,.12));
float spin(){return 6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));}
float shade(vec3 q){
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return 1.;
  float a=spin(),c=cos(a),s=sin(a);mat2 m=mat2(c,s,-s,c);
  float far=0.,n=0.;
  for(int i=0;i<12;i++){float z=texture(uDepth,q.xy+m*D[i]*uTexel*22.).r;if(z<q.z-.002){far+=q.z-z;n+=1.;}}
  if(n<.5)return 1.;
  float w=clamp(far/n*uTexel*420.,uTexel*1.6,uTexel*14.);
  float t=0.;for(int i=0;i<12;i++)t+=texture(uShade,vec3(q.xy+m*D[i]*w,q.z-.0012));
  return t/12.;
}
vec4 near(vec2 xz){return texture(uNear,(xz-uArea.xy)/uArea.zw);}
float blockShade(vec3 p){ // The soft dark edge where a block meets the floor.
  float o=1.;for(int i=0;i<2;i++){if(uBaseH[i]<.02)continue;vec4 b=uBase[i];
    vec2 q=max(vec2(b.x,b.z)-p.xz,p.xz-vec2(b.y,b.w));float d=length(max(q,0.));o*=1.-.38*exp(-d*3.2)*min(1.,uBaseH[i]*.5);}
  return o;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 out3(vec3 c){return pow(max(c,0.),vec3(1./2.2));}
const vec3 SKY=vec3(.94,.98,1.06),SUN=vec3(1.05,1.,.93);`;

  const thing = make(
    `${place}
out vec3 vP;out vec3 vN;out vec3 vQ;out vec3 vC;flat out vec4 vI;uniform vec3 uTone[4];
void main(){put();vP=P;vN=N;vec4 q=uSun*vec4(P+N*.03,1.);vQ=q.xyz*.5+.5;vC=uBox==1?uTone[3]:uTone[int(iB.z)]*(1.+iB.w);vI=uBox==1?vec4(0,-9,0,0):iA;gl_Position=uView*vec4(P,1.);}`,
    `in vec3 vP;in vec3 vN;in vec3 vQ;in vec3 vC;flat in vec4 vI;out vec4 o;uniform vec3 uEye;${light}
void main(){vec3 N=normalize(vN);float sun=max(dot(N,uL),0.);float s=sun>0.?shade(vQ):0.;
  vec4 d=near(vP.xz);float up=clamp((vP.y-max(vI.y,0.))/${TALL},0.,1.);float ao=1.;vec3 warm=vec3(0.);
  if(vI.y>-5.){vec2 e=vP.xz-vI.xz;float others=max(d.a-exp(-dot(e,e)*1.4),0.);
    float side=1.-smoothstep(.75,1.,up);ao=exp(-others*(1.45*(1.-up)+.35)*side)*mix(.72,1.,smoothstep(0.,.35,up));
    warm=d.rgb/max(d.a,.01)*side*(1.-exp(-others*.9))*.16;}
  else{float t=smoothstep(.6,.95,N.y);ao=mix(1.,exp(-d.a*.5),t*step(vP.y,vP.y));ao*=mix(mix(.86,1.,smoothstep(0.,2.5,vP.y)),1.,t);}
  float sky=.5+.5*N.y;
  vec3 a=lin(vC);vec3 c=a*(SKY*mix(.40,.66,sky)*ao+SUN*sun*s*.78+warm);
  vec3 V=normalize(uEye-vP),H=normalize(V+uL);float g=pow(max(dot(N,H),0.),22.)*.10*s*sun;
  float rim=pow(1.-max(dot(N,V),0.),4.)*.10*ao;
  o=vec4(out3(c+g+rim*SKY),1.);}`,
  );
  const ground = make(
    `layout(location=0) in vec2 aQ;uniform vec4 uArea;uniform mat4 uView;uniform mat4 uSun;out vec3 vP;out vec3 vQ;
void main(){vP=vec3(uArea.x+uArea.z*(aQ.x*.5+.5),0.,uArea.y+uArea.w*(aQ.y*.5+.5));vQ=(uSun*vec4(vP,1.)).xyz*.5+.5;gl_Position=uView*vec4(vP,1.);}`,
    `in vec3 vP;in vec3 vQ;out vec4 o;uniform vec3 uFloor;uniform float uLine;uniform vec2 uSize;${light}
void main(){vec4 d=near(vP.xz);float s=shade(vQ);vec3 c=lin(uFloor);
  float e=smoothstep(0.,.10,gl_FragCoord.y/uSize.y);
  float ao=mix(1.,exp(-d.a*.8),smoothstep(.25,1.1,d.a))*blockShade(vP);
  vec3 k=mix(vec3(.60,.63,.69),vec3(1.),s)*ao;
  vec3 bounce=d.a>.001?d.rgb/d.a*(1.-exp(-d.a*.8))*.13:vec3(0.);
  c=c*mix(vec3(1.),k,e)+bounce*e;
  float w=fwidth(vP.z);float l=1.-smoothstep(.045,.045+w,abs(vP.z-uLine));
  c=mix(c,vec3(.006),l*step(-900.,uLine));
  o=vec4(out3(c),1.);}`,
  );
  const cast = make(`${place}void main(){put();gl_Position=uSun*vec4(P,1.);}`, "void main(){}");
  const blot = make(
    `layout(location=0) in vec2 aQ;layout(location=2) in vec4 iA;layout(location=3) in vec4 iB;uniform vec4 uArea;uniform vec3 uTone[4];out vec2 q;out vec3 c;out float h;
void main(){q=aQ*2.;c=pow(uTone[int(iB.z)],vec3(2.2));h=1./(1.+iA.w*iA.w*3.);vec2 p=(iA.xz+q-uArea.xy)/uArea.zw*2.-1.;gl_Position=vec4(p,0.,1.);}`,
    `in vec2 q;in vec3 c;in float h;out vec4 o;uniform float uPart;void main(){float k=(exp(-dot(q,q)*1.4)-.0037)*h*uPart;o=vec4(c*k,k);}`,
  );

  // The piece: one turned shape, a soft-edged foot that narrows into a round top.
  const outline = [[0.41, 0]];
  for (let i = 0; i <= 3; i++) {
    const a = (i / 3) * 1.75;
    outline.push([0.41 + 0.06 * Math.sin(a), 0.06 - 0.06 * Math.cos(a)]);
  }
  for (const [r, y] of [[0.452, 0.2], [0.424, 0.4], [0.392, 0.6], [0.368, 0.74]]) outline.push([r, y]);
  for (let i = 0; i <= 7; i++) {
    const a = 0.12 + (i / 7) * (Math.PI / 2 - 0.12);
    outline.push([0.364 * Math.cos(a), TALL - 0.364 + 0.364 * Math.sin(a)]);
  }
  const around = matchMedia("(max-width: 760px)").matches ? 16 : 26;
  const peg = [];
  const pegI = [];
  outline.forEach(([r, y], i) => {
    const [p, q] = [outline[Math.max(i - 1, 0)], outline[Math.min(i + 1, outline.length - 1)]];
    let [nx, ny] = [q[1] - p[1], p[0] - q[0]];
    if (i === outline.length - 1) [nx, ny] = [0, 1];
    const l = Math.hypot(nx, ny) || 1;
    for (let k = 0; k <= around; k++) {
      const a = (k / around) * 2 * Math.PI;
      peg.push(r * Math.cos(a), y, r * Math.sin(a), (nx / l) * Math.cos(a), ny / l, (nx / l) * Math.sin(a));
      if (i && k) {
        const b = i * (around + 1) + k;
        pegI.push(b - around - 2, b - 1, b - around - 1, b - around - 1, b - 1, b);
      }
    }
  });
  // The block: a ball cut in eight and pulled apart, which gives a box with rounded edges.
  const box = [];
  const boxI = [];
  const ups = [[90, 1], [60, 1], [30, 1], [0, 1], [0, -1], [-30, -1], [-90, -1]];
  const rounds = [];
  for (let q = 0; q < 4; q++) for (const t of [0, 30, 60, 90]) rounds.push([q * 90 + t, q]);
  rounds.push(rounds[0]);
  const rad = Math.PI / 180;
  ups.forEach(([u, sy], i) =>
    rounds.forEach(([t, q], k) => {
      const n = [Math.cos(u * rad) * Math.cos(t * rad), Math.sin(u * rad), Math.cos(u * rad) * Math.sin(t * rad)];
      box.push(...n, q === 0 || q === 3 ? 1 : -1, sy, q < 2 ? 1 : -1);
      if (i && k) {
        const b = i * rounds.length + k;
        const w = rounds.length;
        boxI.push(b - w - 1, b - 1, b - w, b - w, b - 1, b);
      }
    }),
  );
  boxI.push(0, 4, 8, 0, 8, 12);

  const MOST = 2000;
  const data = new Float32Array(MOST * 8);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  const mesh = (verts, size, index, each) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    for (let i = 0; i < size.length; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size[i], gl.FLOAT, false, 4 * size.reduce((a, b) => a + b), i * 12);
    }
    if (each) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      for (const i of [2, 3]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 2) * 16);
        gl.vertexAttribDivisor(i, 1);
      }
    }
    if (index) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    return { vao, n: index?.length };
  };
  const pegs = mesh(peg, [3, 3], pegI, true);
  const boxes = mesh(box, [3, 3], boxI);
  const quad = mesh([-1, -1, 1, -1, -1, 1, 1, 1], [2]);
  const blots = mesh([-1, -1, 1, -1, -1, 1, 1, 1], [2], null, true);

  const SUN = matchMedia("(max-width: 760px)").matches ? 1024 : 2048;
  const texture = (inside, format, type, w, h, filter) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, inside, w, h, 0, format, type, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const target = (t, at) => {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, at, gl.TEXTURE_2D, t, 0);
    return f;
  };
  const sunMap = texture(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, SUN, SUN, gl.NEAREST);
  const sunTo = target(sunMap, gl.DEPTH_ATTACHMENT);
  const half = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
  const NEAR = 512;
  const nearMap = half ? texture(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, NEAR, NEAR, gl.LINEAR) : texture(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, NEAR, NEAR, gl.LINEAR);
  const nearTo = target(nearMap, gl.COLOR_ATTACHMENT0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const compare = gl.createSampler();
  gl.samplerParameteri(compare, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.samplerParameteri(compare, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.samplerParameteri(compare, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => a.map((v) => v / Math.hypot(...a));
  const L = unit(LIGHT);
  const LX = unit(cross([0, 1, 0], L));
  const LY = cross(L, LX);
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);

  // items: x, y, z, colour, lean x, lean z, tone. view: W, H, s. blocks: up to two.
  const draw = (W, H, s, items, { plinths = [], line = -1000, icon = false, fine = 0 } = {}) => {
    const ratio = icon ? 1 : fine || Math.min(devicePixelRatio || 1, W < 760 ? 2 : 1.75);
    const [w, h] = [Math.round(W * ratio), Math.round(H * ratio)];
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    const n = Math.min(items.length, MOST);
    for (let i = 0; i < n; i++) {
      const p = items[i];
      data.set([p.x, p.y, p.z, p.lift ?? p.y, p.tx || 0, p.tz || 0, p.c, p.tone || 0], i * 8);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 8);

    const cam = lens(W, H, s);
    const corners = [cam.floor(-40, -60), cam.floor(W + 40, -60), cam.floor(-40, H + 90), cam.floor(W + 40, H + 90)];
    const area = [Math.min(...corners.map((c) => c[0])), corners[0][1]];
    area.push(Math.max(...corners.map((c) => c[0])) - area[0], corners[2][1] - area[1]);
    // Camera and sun, written out by hand because there is nothing else to do with matrices here.
    const [a, b] = [(2 * cam.F) / W, (2 * cam.F) / H];
    const [zn, zf] = [cam.D * 0.4, cam.D * 2.2];
    const [A, B] = [(zf + zn) / (zf - zn), (-2 * zf * zn) / (zf - zn)];
    const view = [a, 0, 0, 0, 0, b * COS, -SIN * A, -SIN, 0, -b * SIN, -COS * A, -COS, 0, 0, cam.D * A + B, cam.D];
    const high = Math.max(TALL + 0.3, ...plinths.map((p) => (p ? p.h + TALL + 0.3 : 0)));
    const box3 = corners.flatMap(([x, z]) => [[x, 0, z], [x, high, z]]);
    const fit = [LX, LY, L].map((k) => {
      const all = box3.map((p) => dot(k, p));
      return [Math.min(...all), Math.max(...all)];
    });
    const sun = new Float32Array(16);
    [LX, LY, L].forEach((k, r) => {
      const [lo, hi] = fit[r];
      const sign = r === 2 ? -1 : 1;
      for (let c = 0; c < 3; c++) sun[c * 4 + r] = (sign * 2 * k[c]) / (hi - lo);
      sun[12 + r] = (-sign * (hi + lo)) / (hi - lo);
    });
    sun[15] = 1;

    const set = ({ p, u }) => {
      gl.useProgram(p);
      gl.uniformMatrix4fv(u.uView ?? null, false, view);
      gl.uniformMatrix4fv(u.uSun ?? null, false, sun);
      gl.uniform4fv(u.uArea ?? null, area);
      gl.uniform3fv(u.uL ?? null, L);
      gl.uniform1f(u.uTexel ?? null, 1 / SUN);
      gl.uniform1i(u.uShade ?? null, 0);
      gl.uniform1i(u.uDepth ?? null, 1);
      gl.uniform1i(u.uNear ?? null, 2);
      gl.uniform3fv(u["uTone[0]"] ?? null, ["#f4622a", "#5a9fe6", "#25262a", "#f4f4f2"].flatMap(hex));
      const rect = [0, 1].flatMap((i) => (plinths[i] ? [plinths[i].x0, plinths[i].x1, plinths[i].z0, plinths[i].z1] : [0, 0, 0, 0]));
      gl.uniform4fv(u["uBase[0]"] ?? null, rect);
      gl.uniform2f(u.uBaseH ?? null, plinths[0]?.h ?? 0, plinths[1]?.h ?? 0);
      return u;
    };
    const solids = (u) => {
      gl.uniform1i(u.uBox, 1);
      gl.bindVertexArray(boxes.vao);
      for (const p of plinths) {
        if (!p || p.h < 0.02) continue;
        gl.uniform4f(u.uRect, p.x0, p.x1, p.z0, p.z1);
        gl.uniform1f(u.uHigh, p.h);
        gl.drawElements(gl.TRIANGLES, boxes.n, gl.UNSIGNED_SHORT, 0);
      }
      gl.uniform1i(u.uBox, 0);
      gl.bindVertexArray(pegs.vao);
      if (n) gl.drawElementsInstanced(gl.TRIANGLES, pegs.n, gl.UNSIGNED_SHORT, 0, n);
    };
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sunTo);
    gl.viewport(0, 0, SUN, SUN);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 3);
    solids(set(cast));
    gl.disable(gl.POLYGON_OFFSET_FILL);

    gl.bindFramebuffer(gl.FRAMEBUFFER, nearTo);
    gl.viewport(0, 0, NEAR, NEAR);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const u = set(blot);
    gl.uniform1f(u.uPart, half ? 1 : 0.2);
    gl.bindVertexArray(blots.vao);
    if (n) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    const back = hex(GROUND);
    if (icon) gl.clearColor(0, 0, 0, 0);
    else gl.clearColor(...back, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sunMap);
    gl.bindSampler(0, compare);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, sunMap);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, nearMap);
    const t = set(thing);
    gl.uniform3f(t.uEye, 0, cam.D * SIN, cam.D * COS);
    solids(t);
    if (!icon) {
      const g = set(ground);
      gl.uniform3fv(g.uFloor, back);
      gl.uniform1f(g.uLine, line ?? -1000);
      gl.uniform2f(g.uSize, w, h);
      gl.bindVertexArray(quad.vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.bindVertexArray(null);
    gl.bindSampler(0, null);
  };
  return { canvas, draw };
})();

// Without WebGL the same arrangement is drawn once, flat, on an ordinary canvas.
const drawFlat = (canvas, W, H, s, items, { plinths = [], line = -1000 } = {}) => {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  [canvas.width, canvas.height] = [W * ratio, H * ratio];
  const c = canvas.getContext("2d");
  c.scale(ratio, ratio);
  const cam = lens(W, H, s);
  if (line > -900) {
    c.fillStyle = "#17181b";
    c.fillRect(0, cam.at(0, 0, line)[1] - 1.5, W, 3);
  }
  for (const p of plinths) {
    if (!p || p.h < 0.02) continue;
    const at = (x, y, z) => cam.at(x, y, z);
    for (const [tone, pts] of [["#fafaf8", [[p.x0, p.h, p.z0], [p.x1, p.h, p.z0], [p.x1, p.h, p.z1], [p.x0, p.h, p.z1]]], ["#d9d9d6", [[p.x0, p.h, p.z1], [p.x1, p.h, p.z1], [p.x1, 0, p.z1], [p.x0, 0, p.z1]]]]) {
      c.fillStyle = tone;
      c.beginPath();
      pts.forEach((q) => c.lineTo(...at(...q).slice(0, 2)));
      c.fill();
    }
  }
  const tones = [["#d44f1c", "#f8804f"], ["#3f80c4", "#8cbff2"], ["#17181b", "#45474d"]];
  for (const p of [...items].sort((a, b) => a.z - b.z)) {
    const [x, y] = cam.at(p.x, p.y, p.z);
    const top = cam.at(p.x, p.y + TALL, p.z)[1];
    const r = s * 0.47;
    c.fillStyle = tones[p.c][0];
    c.beginPath();
    c.ellipse(x, y, r, r * SIN, 0, 0, Math.PI);
    c.ellipse(x, top, r * 0.86, r * 0.86 * SIN, 0, Math.PI, 0);
    c.fill();
    c.fillStyle = tones[p.c][1];
    c.beginPath();
    c.ellipse(x, top, r * 0.86, r * 0.86 * SIN, 0, 0, 7);
    c.fill();
  }
};
let flat = !!paint.flat;
const tone = (i) => 0.05 * Math.sin(i * 12.9898);

/* The crowd: pieces that slide, lean, bump into each other and come to rest. */
const crowd = (() => {
  let pegs = []; // Everything on the floor now.
  const ids = [null, null];
  let host = null; // Element the scene fills.
  let slot = null; // Clear area inside it.
  let ask = null; // { name, jobs, done, after }
  let plan = null;
  let s = 0;
  let blocks = [null, null];
  let frame = 0;
  let pending = 0;
  let last = 0;
  let clock = 0; // Seconds since the last rearrangement.
  let quiet = 0;
  let slow = 0;
  let instant = calm;
  let seen = true;
  let canvas = paint.canvas;
  const finger = { x: 0, z: 0, px: 0, pz: 0, until: 0, sx: 0, sy: 0 };

  const measure = () => {
    const h = host.getBoundingClientRect();
    const r = slot.getBoundingClientRect();
    return { W: h.width, H: h.height, r: { x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height } };
  };
  let v = null;

  // Give every piece a spot near it, so the crowd flows instead of crossing itself.
  const assign = (list, spots) => {
    const by = (k) => (a, b) => k(a) - k(b);
    const rows = Math.max(1, Math.round(Math.sqrt(spots.length)));
    const p = [...list].sort(by((q) => q.x));
    const t = [...spots].sort(by((q) => q[0]));
    for (let i = 0; i < t.length; i += rows) {
      const some = p.slice(i, i + rows).sort(by((q) => q.z));
      t.slice(i, i + rows).sort(by((q) => q[1])).forEach((q, k) => {
        if (!some[k]) return;
        [some[k].hx, some[k].hz] = q;
      });
    }
  };

  const layout = (fresh) => {
    if (!host || !ask) return;
    v = measure();
    if (v.r.w < 40 || v.r.h < 40) return;
    plan = arrange[ask.name](v, ask.jobs.map(pieces), ask.jobs, ask.done);
    if (!s) s = plan.s;
    [0, 1].forEach((i) => {
      const n = plan.spots[i].length;
      const id = ask.jobs[i]?.id ?? null;
      let mine = pegs.filter((p) => p.c === i && !p.out);
      if (ids[i] !== id || mine.length !== n) {
        for (const p of mine) {
          p.out = true;
          p.wait = Math.random() * 0.15;
          p.hx = (i ? 1 : -1) * (v.W / 2 / plan.s + 4);
          p.hz = p.z;
        }
        ids[i] = id;
        mine = plan.spots[i].map(([x, z], k) => ({
          c: i, tone: tone(k + i * 500), x: x + 0.3 * Math.random(), z: z + 0.3 * Math.random(), y: v.H / plan.s + 2 + Math.random() * 9,
          vx: 0, vz: 0, vy: 0, tx: 0, tz: 0, wx: (Math.random() - 0.5) * 5, wz: (Math.random() - 0.5) * 5, hx: x, hz: z, wait: 0, fresh: true, step: Math.random() * 6,
        }));
        pegs.push(...mine);
        return;
      }
      assign(mine, plan.spots[i]);
      if (fresh) for (const p of mine) p.wait = 0.22 * Math.random();
    });
    const you = pegs.find((p) => p.c === 2);
    if (plan.you) {
      if (you) [you.hx, you.hz, you.out] = [...plan.you, false];
      else pegs.push({ c: 2, tone: 0, x: plan.you[0], z: plan.you[1], y: 12, vx: 0, vz: 0, vy: 0, tx: 0, tz: 0, wx: 0, wz: 0, hx: plan.you[0], hz: plan.you[1], wait: 0, fresh: true, step: 0 });
    } else if (you) pegs = pegs.filter((p) => p !== you);
    ask.after?.(plan, v);
    // Words above and below the clear area are never crossed by a moving piece.
    canvas.style.setProperty("--from", v.r.y + "px");
    canvas.style.setProperty("--to", v.r.y + v.r.h + "px");
    if (fresh) clock = 0;
    quiet = 0;
    if (instant || flat) settle();
    else wake();
  };

  const base = (p) => {
    // A piece stands on its block when it is over it.
    const b = blocks[p.c];
    if (!b || p.out || p.x < b.x0 || p.x > b.x1 || p.z < b.z0 || p.z > b.z1) return 0;
    return b.h;
  };

  const settle = () => {
    pegs = pegs.filter((p) => !p.out);
    s = plan.s;
    blocks = plan.plinths ? plan.plinths.map((b) => ({ ...b })) : [null, null];
    for (const p of pegs) {
      Object.assign(p, { x: p.hx, z: p.hz, vx: 0, vy: 0, vz: 0, tx: 0, tz: 0, wx: 0, wz: 0, wait: 0, fresh: false });
      p.y = base(p);
    }
    cancelAnimationFrame(frame);
    frame = 0;
    host.classList.remove("moving");
    // Several changes in one go need only one picture.
    if (!pending) pending = requestAnimationFrame(() => ((pending = 0), draw()));
  };

  const draw = () => {
    if (!v || !host.isConnected) return;
    const lift = pegs.map((p) => ((p.lift = p.y - base(p)), p));
    const more = { plinths: blocks, line: plan.floorLine };
    if (flat) drawFlat(canvas, v.W, v.H, s, lift, more);
    else paint.draw(v.W, v.H, s, lift, more);
  };

  const cells = new Map();
  const step = (dt) => {
    clock += dt;
    s += (plan.s - s) * (1 - Math.exp(-dt * 5));
    let busy = Math.abs(plan.s - s) > plan.s * 0.002 ? 1 : 0;
    // Blocks rise once the crowd is over them, and sink before it leaves.
    let ready = true;
    const home = clock > 1 && (clock > 3 || pegs.every((p) => p.out || (p.y < 1 && Math.abs(p.x - p.hx) + Math.abs(p.z - p.hz) < 2)));
    [0, 1].forEach((i) => {
      const goal = plan.plinths?.[i];
      const b = blocks[i];
      if (!goal) {
        if (!b) return;
        b.h -= Math.max(b.h * 9, 3) * dt;
        busy = 1;
        if (b.h <= 0) blocks[i] = null;
        return;
      }
      if (!b || Math.abs(b.x0 - goal.x0) + Math.abs(b.z1 - goal.z1) + Math.abs(b.x1 - goal.x1) > 0.01) blocks[i] = { ...goal, h: b?.h ?? 0 };
      if (home || blocks[i].h > 0.5) {
        const c = blocks[i];
        c.h += (goal.h - c.h) * (1 - Math.exp(-dt * 4.5));
        if (Math.abs(goal.h - c.h) > 0.01) busy = 1;
        else c.h = goal.h;
      } else ready = false;
    });
    if (!ready) busy = 1;

    const now = performance.now();
    const poke = now < finger.until;
    const R = Math.max(1.5, (v.W < 600 ? 30 : 44) / s);
    const loose = clamp(1 - (clock - 1.2) / 0.8, 0.06, 1); // Bumping fades so nobody blocks a spot for ever.
    cells.clear();
    for (const p of pegs) {
      const floor = base(p);
      if (p.wait > 0) {
        p.wait -= dt;
        busy = 1;
      } else if (!p.fresh || p.y < 3) {
        const [dx, dz] = [p.hx - p.x, p.hz - p.z];
        const d = Math.hypot(dx, dz);
        const fast = Math.min(d * 5, p.out ? 60 : 36);
        const grip = p.held > 0 ? 1.4 : 9;
        const k = 1 - Math.exp(-dt * grip);
        p.vx += ((d ? (dx / d) * fast : 0) - p.vx) * k;
        p.vz += ((d ? (dz / d) * fast : 0) - p.vz) * k;
        if (d > 0.03) busy = 1;
      }
      if (p.held > 0) p.held -= dt;
      if (poke && p.y - floor < 1.5) {
        // Nearest point of the finger's path since the last step.
        const [ax, az] = [finger.x - finger.px, finger.z - finger.pz];
        const t = clamp(((p.x - finger.px) * ax + (p.z - finger.pz) * az) / (ax * ax + az * az || 1), 0, 1);
        const [ex, ez] = [p.x - finger.px - ax * t, p.z - finger.pz - az * t];
        const e = Math.hypot(ex, ez) || 0.01;
        if (e < R) {
          const push = R - e;
          p.x += (ex / e) * push * 0.5;
          p.z += (ez / e) * push * 0.5;
          p.vx += (ex / e) * push * 14;
          p.vz += (ez / e) * push * 14;
          p.wx += (ex / e) * push * 7;
          p.wz += (ez / e) * push * 7;
          p.held = 0.35;
          busy = 1;
        }
      }
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      // Falling and landing.
      if (p.y > floor || p.vy) {
        p.vy -= 62 * dt;
        p.y += p.vy * dt;
        busy = 1;
        if (p.y <= floor) {
          p.y = floor;
          if (p.vy < -7) {
            p.vy *= -0.24;
            p.wx += (Math.random() - 0.5) * 7;
            p.wz += (Math.random() - 0.5) * 7;
          } else p.vy = 0;
          p.fresh = false;
        }
      } else if (p.y < floor) p.y = floor;
      // Leaning: a stiff wobble, tipped by speed. Walking pieces rock from side to side.
      const speed = Math.hypot(p.vx, p.vz);
      p.step += speed * dt * 1.7;
      const rock = Math.min(speed * 0.02, 0.13) * Math.sin(p.step);
      const gx = p.vx * 0.006 + (speed > 0.5 ? (-p.vz / speed) * rock : 0);
      const gz = p.vz * 0.006 + (speed > 0.5 ? (p.vx / speed) * rock : 0);
      p.wx += ((gx - p.tx) * 260 - p.wx * 9) * dt;
      p.wz += ((gz - p.tz) * 260 - p.wz * 9) * dt;
      p.tx = clamp(p.tx + p.wx * dt, -0.6, 0.6);
      p.tz = clamp(p.tz + p.wz * dt, -0.6, 0.6);
      if (Math.abs(p.tx) + Math.abs(p.tz) > 0.006 || Math.abs(p.wx) + Math.abs(p.wz) > 0.1) busy = 1;
      if (p.y < 2 + floor && !p.out) {
        const key = Math.floor(p.x) * 4096 + Math.floor(p.z);
        const list = cells.get(key);
        if (list) list.push(p);
        else cells.set(key, [p]);
      }
    }
    finger.px = finger.x;
    finger.pz = finger.z;
    const strong = poke || pegs.some((p) => p.held > 0) ? Math.max(loose, 0.6) : loose;
    for (const [key, list] of cells) {
      for (const o of [0, 1, 4095, 4096, 4097]) {
        const other = o ? cells.get(key + o) : list;
        if (!other) continue;
        for (let i = 0; i < list.length; i++)
          for (let k = o ? 0 : i + 1; k < other.length; k++) {
            const [p, q] = [list[i], other[k]];
            const [dx, dz] = [q.x - p.x, q.z - p.z];
            const d2 = dx * dx + dz * dz;
            if (d2 >= 0.96 || !d2) continue;
            const d = Math.sqrt(d2);
            const push = ((0.98 - d) / d) * 0.42 * strong;
            p.x -= dx * push;
            p.z -= dz * push;
            q.x += dx * push;
            q.z += dz * push;
            p.wx -= dx * push * 3;
            p.wz -= dz * push * 3;
            q.wx += dx * push * 3;
            q.wz += dz * push * 3;
          }
      }
    }
    if (pegs.some((p) => p.out)) {
      const edge = v.W / 2 / s + 2;
      pegs = pegs.filter((p) => !p.out || Math.abs(p.x) < edge);
      busy = 1;
    }
    return busy || poke;
  };

  const tick = (now) => {
    frame = 0;
    if (!host?.isConnected || !plan) return;
    if (!seen) return;
    const gone = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    // A machine that cannot keep up gets the finished arrangement straight away.
    slow = gone > 0.11 && gone < 3 ? slow + 1 : 0;
    if (slow > 5 && !query.has("motion")) {
      instant = true;
      return settle();
    }
    let busy = false;
    for (let t = Math.min(gone, 0.05); t > 0.0005; t -= 1 / 60) busy = step(Math.min(t, 1 / 60)) || busy;
    if (!busy) quiet += 1;
    else quiet = 0;
    // At rest for a moment, or taking far too long: snap the last hair's breadth and stop drawing.
    if (quiet > 2 || (clock > 7 && now > finger.until + 2500)) return settle();
    draw();
    host.classList.toggle("moving", clock < 1.15); // Labels wait until the pieces are nearly home.
    frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (frame || instant || flat || !seen) return;
    last = 0;
    slow = 0;
    host.classList.toggle("moving", clock < 1.15);
    frame = requestAnimationFrame(tick);
  };

  const size = new ResizeObserver(() => {
    if (!host?.isConnected) return;
    const now = measure();
    if (v && Math.abs(now.W - v.W) < 1 && Math.abs(now.H - v.H) < 1 && Math.abs(now.r.y - v.r.y) < 1 && Math.abs(now.r.h - v.r.h) < 1) return;
    layout(false);
  });
  const watch = new IntersectionObserver((list) => {
    seen = list.at(-1).isIntersecting;
    // Out of sight nothing moves: finish the arrangement at once.
    if (!seen && plan && frame) settle();
  });

  const poke = (px, py) => {
    if (instant || flat || !plan || calm) return;
    const [x, z] = lens(v.W, v.H, s).floor(px, py);
    const now = performance.now();
    if (now > finger.until) [finger.px, finger.pz] = [x, z];
    [finger.x, finger.z] = [x, z];
    finger.until = now + 420; // The finger lifts when it stops, so the figures close up again.
    wake();
  };
  const listen = (el) => {
    const at = (e) => {
      if (e.target.closest("a, button, input, .finder")) return;
      const b = el.getBoundingClientRect();
      poke(e.clientX - b.left, e.clientY - b.top - (s * TALL * COS) / 2);
    };
    el.addEventListener("pointermove", at, { passive: true });
    el.addEventListener("pointerdown", at, { passive: true });
    el.addEventListener("pointercancel", () => (finger.until = 0));
    // Left and right arrows walk a finger through the crowd.
    const key = $(".push", el);
    let x = 0;
    key?.addEventListener("click", () => sweep());
    key?.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      x = clamp((x || (e.key === "ArrowRight" ? v.r.x : v.r.x + v.r.w)) + (e.key === "ArrowRight" ? 34 : -34), v.r.x, v.r.x + v.r.w);
      poke(x, v.r.y + v.r.h * 0.55);
    });
  };
  // One slow stroke through the middle, for the button.
  const sweep = () => {
    const from = performance.now();
    const go = (now) => {
      const t = (now - from) / 900;
      if (t > 1 || !host?.isConnected) return;
      poke(v.r.x + v.r.w * t, v.r.y + v.r.h * (0.55 + 0.12 * Math.sin(t * 9)));
      requestAnimationFrame(go);
    };
    if (!instant) requestAnimationFrame(go);
  };

  if (!flat)
    canvas.addEventListener("webglcontextlost", () => {
      // Start again without WebGL.
      flat = instant = true;
      canvas = document.createElement("canvas");
      canvas.className = "scene";
      paint.canvas.replaceWith(canvas);
      dispatchEvent(new Event("hashchange"));
    });

  return {
    // Move the scene into `el`. Pieces already on the floor walk to the new arrangement.
    show(el, clear, name, two, more = {}) {
      const moved = host !== el;
      host = el;
      slot = clear;
      ask = { name, jobs: two, ...more };
      if (moved) {
        size.disconnect();
        watch.disconnect();
        el.prepend(canvas);
        seen = true;
        size.observe(el);
        size.observe(clear);
        watch.observe(el);
        listen(el);
      }
      layout(true);
    },
    // A small finished picture of an arrangement, for the row under the glass. Fewer pieces, same ratio.
    small(name, two, W, H) {
      const w = { W, H, mini: true, r: { x: 6, y: 6, w: W - 24, h: H - 12 } };
      const n = two.map(pieces);
      const less = Math.min(1, clamp(W / 3.6, 16, 32) / Math.max(...n, 1));
      const a = arrange[name](w, n.map((k) => (k ? Math.max(1, Math.round(k * less)) : 0)), two);
      const items = a.spots.flatMap((spots, i) => spots.map(([x, z], k) => ({ x, z, y: a.plinths?.[i].h ?? 0, lift: 0, c: i, tone: tone(k + i * 500) })));
      const extra = { plinths: a.plinths, line: a.floorLine, fine: 2.5 };
      const c = document.createElement("canvas");
      if (flat) drawFlat(c, W, H, a.s, items, extra);
      else {
        paint.draw(W, H, a.s, items, extra);
        [c.width, c.height] = [paint.canvas.width, paint.canvas.height];
        c.getContext("2d").drawImage(paint.canvas, 0, 0);
        if (host?.isConnected && plan) draw();
      }
      return c;
    },
    // The dark piece on its own, for a question that has an answer.
    you(W, H) {
      const c = document.createElement("canvas");
      const s = Math.min(W * 0.62, H * 0.56);
      const extra = { fine: 2.5 };
      if (flat) drawFlat(c, W, H, s, [{ x: 0, y: 0, z: 0.5, c: 2, lift: 0 }], extra);
      else {
        paint.draw(W, H, s, [{ x: 0, y: 0, z: 0.5, c: 2, lift: 0 }], extra);
        [c.width, c.height] = [paint.canvas.width, paint.canvas.height];
        c.getContext("2d").drawImage(paint.canvas, 0, 0);
        if (host?.isConnected && plan) draw();
      }
      return c;
    },
    redraw: draw,
    get resting() {
      return !frame && !pending;
    },
    get pegs() {
      return pegs;
    },
    live: () => !calm && !flat,
  };
})();

// One piece of each colour, photographed by the same camera, for keys and headings.
const icons = [0, 1, 2].map((c) => {
  const one = [{ x: 0, y: 0, z: 0, c, lift: 0 }];
  const c2 = document.createElement("canvas");
  if (flat) drawFlat(c2, 60, 60, 44, [{ ...one[0], y: -0.55 }]);
  else {
    paint.draw(120, 120, 84, [{ ...one[0], y: -0.55 }], { icon: true });
    [c2.width, c2.height] = [120, 120];
    c2.getContext("2d").drawImage(paint.canvas, 0, 0);
  }
  return c2.toDataURL();
});
document.documentElement.style.cssText = icons.map((u, i) => `--peg${i}:url(${u})`).join(";");

/* ---------- The optics: one small canvas that travels with the glass ---------- */

// The floor under the glass is painted flat into a texture. This bends it through a thick slab with a rounded shoulder.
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
const slab = (() => {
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
    row?.measure();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    self.ok = build();
    row?.measure();
  });
  return self;
})();

/* The row: four small pictures of the crowds, with the glass resting on one. */

// Choices are ordinary radio buttons, so a click, a tap, the arrow keys and screen readers work without the glass.
let row = null;
let arrived = false;
const still = matchMedia("(prefers-reduced-motion: reduce)");
const rowHtml = (label, words, more = "") =>
  `<div class="row ${more}" role="radiogroup" aria-label="${esc(label)}" style="--n:${words.length}">${words
    .map((w, i) => `<label><input type="radio" name="row" value="${i}"><i class="pic"></i><b>${esc(w)}</b></label>`)
    .join("")}<span class="pane"></span></div>`;

// picture(i, w, h) gives the small picture for a choice. show(i) runs as the glass passes, commit(i) when it is let go.
const mount = ({ picture, index, show = () => {}, commit = () => {} }) => {
  row?.end();
  const root = $(".row", main);
  const pane = $(".pane", root);
  const inputs = $$("input", root);
  const labels = $$("label", root);
  const s = { x: 0, v: 0, lift: 0, liftV: 0 };
  let cells = [], words = [], pics = [], hold = null, frame = 0, last = 0, seen = index, g = {}, quiet = 0;
  const ends = new AbortController();
  const on = (el, type, f, o) => el.addEventListener(type, f, { signal: ends.signal, ...o });
  const me = {};
  const centre = (i) => cells[i].x + cells[i].w / 2;
  const nearest = (x) => cells.reduce((best, _, i) => (Math.abs(centre(i) - x) < Math.abs(centre(best) - x) ? i : best), 0);
  const see = (i) => {
    if (i === seen) return;
    seen = i;
    show(i);
  };
  const develop = () => {
    pics = labels.map((l, i) => {
      const el = $(".pic", l);
      const [w, h] = [el.offsetWidth, el.offsetHeight];
      const c = w && h ? picture(i, w, h) : null;
      el.replaceChildren(...(c ? [c] : []));
      return c && { c, x: cells[i].x + el.offsetLeft, y: cells[i].y + el.offsetTop, w, h };
    });
  };

  me.measure = () => {
    const r = root.getBoundingClientRect();
    if (!r.width) return;
    const was = g.w;
    root.classList.toggle("plain", !slab.ok);
    cells = labels.map((l) => {
      const c = l.getBoundingClientRect();
      return { x: c.left - r.left, y: c.top - r.top, w: c.width, h: c.height };
    });
    const css = getComputedStyle(root);
    const over = parseFloat(css.getPropertyValue("--over"));
    g = { w: cells[0].w + 2 * over, h: cells[0].h + 2 * over, y: cells[0].y - over, rad: parseFloat(css.getPropertyValue("--round")), deep: parseFloat(css.getPropertyValue("--deep")) };
    pane.style.cssText = `width:${g.w}px;height:${g.h}px;top:${g.y}px`;
    words = $$("label b", root).map((el) => {
      const c = getComputedStyle(el);
      const b = el.getBoundingClientRect();
      return { text: el.textContent, font: `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`, gap: c.letterSpacing, x: b.left - r.left, mid: b.top - r.top + b.height / 2 };
    });
    if (slab.ok) slab.size(g.w + 2 * ROOM, g.h + 2 * ROOM);
    if (g.w !== was) develop();
    if (!hold && (g.w !== was || !frame)) {
      s.x = centre(seen);
      s.v = 0;
    }
    paintGlass();
  };

  // What lies under the glass: the floor, the small crowds and their names.
  const scene = (c, x, y, w, h) => {
    c.fillStyle = GROUND;
    c.fillRect(x, y, w, h);
    for (const p of pics) if (p && p.x < x + w && p.x + p.w > x) c.drawImage(p.c, p.x, p.y, p.w, p.h);
    c.fillStyle = "#17181b";
    for (const t of words) {
      c.font = t.font;
      if ("letterSpacing" in c) c.letterSpacing = t.gap === "normal" ? "0px" : t.gap;
      const m = c.measureText(t.text);
      c.fillText(t.text, t.x, t.mid + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2);
    }
  };
  const paintGlass = () => {
    const pull = Math.min(Math.abs(s.v) / 9000, 0.1);
    const w = g.w * (1 + pull * 0.9) + s.lift * 6;
    const h = g.h * (1 - pull * 0.8) + s.lift * 6;
    pane.style.transform = `translate3d(${s.x - g.w / 2}px,0,0)`;
    if (slab.ok) slab.draw(s.x - slab.w / 2, g.y + g.h / 2 - slab.h / 2, [w / 2, h / 2], Math.min(g.rad, h / 2, w / 2), g.deep, s.lift, scene);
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
    if (still.matches) {
      s.lift = s.v = 0;
      s.x = hold?.moving ? hold.x : centre(seen);
      if (hold?.moving) see(nearest(s.x));
      return paintGlass();
    }
    let busy = false;
    const n = Math.ceil(dt / 0.006); // small steps, so a slow screen settles in the same time
    const lift = hold?.moving ? 1 : 0;
    if (hold?.moving) {
      // The glass is held: it stays under the pointer, with a soft stop at both ends.
      if (!hold.on) hold.off *= Math.exp(-dt * 16);
      const lo = centre(0), hi = centre(cells.length - 1), soft = (o) => (o * 40) / (40 + Math.abs(o));
      let x = hold.x - hold.off;
      if (x < lo) x = lo + soft(x - lo);
      if (x > hi) x = hi + soft(x - hi);
      s.v += ((x - s.x) / dt - s.v) * Math.min(1, dt * 14);
      s.x = x;
      busy = (Math.abs(hold.off) > 0.3 && !hold.on) || Math.abs(s.v) > 4;
      see(nearest(x));
    } else {
      for (let i = 0; i < n; i++) [s.x, s.v] = spring(s.x, s.v, centre(seen), dt / n, 0.4, 0.8);
      if (Math.abs(s.x - centre(seen)) > 0.05 || Math.abs(s.v) > 3) busy = true;
      else [s.x, s.v] = [centre(seen), 0];
    }
    for (let i = 0; i < n; i++) [s.lift, s.liftV] = spring(s.lift, s.liftV, lift, dt / n, 0.26, 1);
    if (Math.abs(s.lift - lift) > 0.004) busy = true;
    else s.lift = lift;
    paintGlass();
    if (busy) wake();
  };
  const go = () => {
    last = performance.now() - 16;
    wake();
  };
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
    hold = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x, on: Math.abs(x - s.x) < g.w / 2, off: 0, start: seen, moving: false, past: [] };
  });
  on(window, "pointermove", (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    const dx = e.clientX - hold.x0, dy = e.clientY - hold.y0;
    const left = root.getBoundingClientRect().left;
    if (!hold.moving) {
      if (Math.abs(dx) < 5) return;
      if (e.pointerType !== "mouse" && Math.abs(dy) > Math.abs(dx)) return;
      hold.moving = true;
      root.setPointerCapture?.(e.pointerId);
      root.classList.add("held");
      hold.off = e.clientX - left - s.x; // no jump as it is picked up
      last = performance.now() - 16;
    }
    hold.x = e.clientX - left;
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

  me.at = () => seen;
  me.refresh = () => {
    develop();
    go();
  };
  me.end = () => {
    ends.abort();
    sizes.disconnect();
    cancelAnimationFrame(frame);
    frame = -1;
    row = null;
  };
  if (slab.ok) root.append(slab.canvas);
  inputs[index].checked = true;
  row = me;
  me.measure();
  // On the first visit the glass slides into place, which shows that it can move.
  if (!arrived && !calm && cells.length > 1) {
    s.x = centre(index) + cells[0].w * (index ? -0.7 : 0.7);
    paintGlass();
    go();
  }
  arrived = true;
  document.fonts?.ready.then(() => row === me && me.measure());
  return me;
};

/* The four questions the crowds answer. */
const main = $("main");
const list = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
const both = () => [job[saved.picks[0]] ?? job[2134], job[saved.picks[1]] ?? job[2422]];
const num = (text, cap) => `<span class="num ${text === none ? "text" : ""}">${text}</span>${cap ? `<p class="cap">${cap}</p>` : ""}`;
const pin = (i) => `<i class="peg p${i}" aria-hidden="true"></i>`;
const px = (n) => Math.round(n) + "px";
const long = (...names) => (names.some((n) => n.length > 34 || /\w{13}/.test(n)) ? "long" : "");
const noGuide = "Avenir has figures for this job but no study guide yet.";

// Names the finding from the two figures, so the heading is always true for the chosen pair.
const finding = (a, b, value, more, same) => {
  if (value(a) === null || value(b) === null) return "One of these figures is not published";
  if (value(a) === value(b)) return same;
  return more(value(a) > value(b) ? a : b, Math.abs(value(a) - value(b)));
};

// Labels are HTML, set beside the pieces from the same numbers that place them.
const tags = (slot, html) => {
  let el = $(".tags", slot);
  if (!el) slot.append((el = Object.assign(document.createElement("div"), { className: "tags" })));
  el.innerHTML = html;
};
const topics = [
  {
    word: "People", name: "people", get: (j) => j.jobs, text: (j) => count(j.jobs), cap: "people in the job", order: "Most people first",
    find: (a, b) => finding(a, b, (j) => j.jobs, (j) => `More people work as ${esc(one(j.name))}`, "The same number of people do each job"),
    note: (two) => (two.length > 1 ? "The bigger the crowd, the more people do the job." : ""),
    alone: "More people do this than", least: "No other job has fewer people",
    from: () => source.jobs(),
    label: (slot, two) => () =>
      tags(slot, two.map((j, i) => (j && j.jobs === null ? `<span class="under" style="left:${two.every(Boolean) ? (i ? 75 : 25) : 50}%;top:45%">Crowd size not published</span>` : "")).join("")),
  },
  {
    word: "Pay", name: "pay", get: (j) => j.pay, text: (j) => gbp(j.pay), cap: "middle yearly pay", order: "Highest pay first",
    find: (a, b) => finding(a, b, (j) => j.pay, (j, by) => `Middle pay is ${gbp(by)} higher for ${esc(one(j.name))}`, "Middle pay is the same"),
    note: (two) => {
      const ranged = two.filter((j) => j.low && j.high);
      if (!ranged.length) return two.some((j) => j.pay !== null) ? "Only the middle figure is published, so the crowd stands at that one point." : "";
      return `The middle half of ${two.length > 1 ? "each" : "the"} crowd lines up by pay. A quarter earn less and a quarter earn more, and they step out. The black line is the middle person.${two
        .filter((j) => j.pay !== null && !(j.low && j.high))
        .map((j) => ` No range is published for ${esc(one(j.name))}, so that crowd stands at the middle pay.`)
        .join("")}`;
    },
    alone: "Pay is higher than in", least: "No other job has lower pay",
    from: (a, b) => source.pay({ widePay: a.widePay || b?.widePay }),
    label: (slot, two) => (a, v) => {
      const { x: ox, y: oy } = v.r;
      let html = "";
      a.labels.forEach((l) => {
        if (l.skip) return;
        const y = l.front - oy;
        if (!l.j) {
          const i = a.labels.indexOf(l);
          html += `<span style="left:0;top:${px(y - 28)}">${esc(two[i].name)}: pay not published</span>`;
          return;
        }
        const i = two.indexOf(l.j);
        const mid = y - l.deep / 2;
        if (l.range)
          html += `<i class="run c${i}" style="left:${px(l.l - ox)};width:${px(l.h - l.l)};top:${px(y + 5)}"></i>
            <span class="to" style="left:${px(l.l - ox - 10)};top:${px(mid)}">${gbp(l.j.low)}</span>
            <span class="from" style="left:${px(l.h - ox + 10)};top:${px(mid)}">${gbp(l.j.high)}</span>`;
        html += `<i class="cut" style="left:${px(l.m - ox - 1.5)};top:${px(l.range || !l.n ? y - l.deep : y + 2)};height:${px(l.range || !l.n ? l.deep + 9 : 7)}"></i>
          <b class="under" style="left:${px(l.m - ox)};top:${px(y + 11)}">${gbp(l.j.pay)}</b>`;
      });
      const wide = v.r.w;
      const per = (a.hi - a.lo) / (a.x(a.hi) - a.x(a.lo));
      const [from, to] = [a.lo - (a.x(a.lo) - ox) * per, a.lo + (wide - (a.x(a.lo) - ox)) * per];
      const step = [5000, 10000, 20000, 25000, 50000].find((n) => n / per > (wide < 600 ? 62 : 90)) ?? 100000;
      let marks = "";
      for (let n = Math.ceil(from / step) * step; n <= to; n += step) {
        const at = a.x(n) - ox;
        if (at > 16 && at < wide - 16) marks += `<span style="left:${px(at)}">${gbpK(n)}</span>`;
      }
      tags(slot, a.labels.some((l) => l.j) ? `${html}<div class="ticks" aria-hidden="true" style="top:${px(a.axis - oy + 4)}">${marks}</div>` : html);
    },
  },
  {
    word: "Growth", name: "growth", get: (j) => j.trend, text: (j) => pct(j.trend), cap: "a year, against the typical job", order: "Fastest growth first",
    find: (a, b) => finding(a, b, (j) => j.trend, (j) => `Growth was faster for ${esc(one(j.name))}`, "Both jobs grew at the same speed"),
    note: () => "The line is the typical UK job. The further a crowd’s front row stands ahead of it, the faster the job grew. A front row behind it means slower growth.",
    alone: "Growth was faster than in", least: "No other job grew more slowly",
    from: (a, b) => source.trend({ wideTrend: a.wideTrend || b?.wideTrend }),
    label: (slot, two) => (plan, v) =>
      tags(slot, plan.labels.map((l, i) => {
        if (l.skip) return "";
        const j = two[i];
        const y = l.front - v.r.y;
        return j.trend === null
          ? `<span class="under" style="left:${px(l.mid - v.r.x)};top:${px(plan.line - v.r.y + 10)}">${none}</span>`
          : `<i class="run c${i}" style="left:${px(l.mid - v.r.x - l.wide / 2)};width:${px(l.wide)};top:${px(y + 5)}"></i><b class="under big" style="left:${px(l.mid - v.r.x)};top:${px(y + 12)}">${pct(j.trend)}</b>`;
      }).join("") + `<span class="line ${two.every(Boolean) ? "" : "left"}" style="top:${px(plan.line - v.r.y)}">Typical<br>job</span>`),
  },
  {
    word: "AI", name: "ai", get: (j) => j.ai, text: (j) => (j.ai === null ? none : String(j.ai)), cap: "AI exposure, out of 100", order: "Most open to AI first",
    find: (a, b) => finding(a, b, (j) => j.ai, (j) => `AI could touch more of the work for ${esc(one(j.name))}`, "AI could touch the same share of both jobs"),
    note: (two) => `${two.length > 1 ? "Each" : "The"} crowd stands on a block as tall as its score. It is not the chance of losing the job.`,
    alone: "AI could touch more of this work than in", least: "No other job is less open to AI",
    from: () => source.ai(),
    label: (slot, two) => (plan, v) => {
      const l = plan.labels.find((_, i) => two[i]);
      const left = two.every(Boolean) ? "50%" : px(l.mid - l.wide / 2 - 16 - v.r.x);
      tags(slot, `<div class="rule" aria-hidden="true" style="left:${left};top:${px(plan.front - plan.top - v.r.y)};height:${px(plan.top)}"><span>100</span><span>0</span></div>`);
    },
  },
];
let topic = 0;

// The big crowd. Moving the glass only changes the question it answers.
const key = () => `<p class="key">Each piece is 1,000 workers.${crowd.live() ? ` <button class="push">Push them</button>` : ""}</p>`;
const stand = (two, i = topic) => {
  const slot = $(".floor .slot", main);
  $(".floor .key", main).hidden = !two.some((j) => j?.jobs);
  crowd.show($(".floor", main), slot, topics[i].name, two, { after: topics[i].label(slot, two) });
};
const glass = (label) => rowHtml(label, topics.map((t) => t.word));
const small = (two) => (i, w, h) => crowd.small(topics[i].name, two(), w, h);
const swapIn = (el, html) => {
  el.innerHTML = html;
  if (!calm) el.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)" });
};
const names = (two) => `<div class="who">${two.map((j, i) => `<p>${pin(i)}${esc(j.name)}</p>`).join("")}</div>`;

const ways = (j, i) => `<div><h3>${pin(i)}${esc(j.name)}</h3>${j.intro ? list(j.days) : `<p>${noGuide}</p>`}</div>`;
const routes = (j, i) =>
  j.intro
    ? `<div><h3>${pin(i)}${esc(j.name)}</h3><p>${esc(j.degree)}.</p>${j.start ? `<p class="gap">Starter pay is about ${gbp(j.start[0])}.</p><p class="src">${source.start(j)}</p>` : ""}<div class="acts"><button class="act" data-plan="${j.id}">Plan this career</button></div></div>`
    : `<div><h3>${pin(i)}${esc(j.name)}</h3><p>${noGuide}</p><div class="acts"><a class="act" href="#job-${j.id}">See the figures</a></div></div>`;

const fillHome = (i, first) => {
  const [a, b] = both();
  const t = topics[i];
  const put = first ? (el, html) => (el.innerHTML = html) : swapIn;
  $$(".fig", main).forEach((el, k) => put(el, num(t.text([a, b][k]), t.cap)));
  put($(".lead"), `<h2>${t.find(a, b)}</h2><div><p>${t.note([a, b])}</p><p class="src">${t.from(a, b)}</p></div>`);
  stand([a, b], i);
};
const fillPair = () => {
  const [a, b] = both();
  const h1 = $("h1", main);
  h1.className = `pair ${long(a.name, b.name)}`;
  h1.innerHTML = `<a href="#job-${a.id}">${esc(a.name)}</a><span class="or"> or </span><a href="#job-${b.id}">${esc(b.name)}</a>`;
  $(".rest").innerHTML = `
    <section><h2>Pay since 2007, after inflation</h2><div class="line-box"></div><p class="src">${source.past()}</p></section>
    <section><h2>What you would do all day</h2><div class="two">${ways(a, 0)}${ways(b, 1)}</div></section>
    <section><h2>What to study first</h2><div class="two">${routes(a, 0)}${routes(b, 1)}</div></section>
    <section class="last"><h2>Not sure which two to compare?</h2><a class="act" href="#quiz">Take the quiz</a></section>`;
  if (a.past.length || b.past.length) payLine($(".line-box"), [a, b]);
  else $(".line-box").outerHTML = "<p>No pay history is published for these jobs.</p>";
};

const pages = {
  home() {
    main.innerHTML = `
      <section class="floor stage">
        <h1></h1>
        <div class="swap pair">${["Change orange job", "Change blue job"].map((l) => `<div><div class="fig"></div><span class="finder" data-label="${l}"></span></div>`).join("")}</div>
        <div class="slot"></div>
        ${key()}
      </section>
      ${glass("What to compare")}
      <section class="lead" aria-live="polite"></section>
      <div class="rest"></div>`;
    fillPair();
    fillHome(topic, true);
    mount({ picture: small(both), index: topic, show: fillHome, commit: (i) => (topic = i) });
    $$(".swap .finder").forEach((el, i) => finder(el, (id) => put(id, i)));
  },

  jobs() {
    main.innerHTML = `
      <div class="beside list"><div class="read">
        <h1>All ${jobs.length} jobs</h1>
        <span class="finder" data-label="Find a job"></span>
        ${glass("Order the list by")}
        <p class="intro say" aria-live="polite"></p>
        <ul class="all"></ul>
        <p class="src foot"></p>
      </div><aside class="floor">${names(both())}<div class="slot"></div><div class="note">${key()}<a class="act" href="#home">Compare my two jobs</a></div></aside></div>`;
    const fill = (i) => {
      const t = topics[i];
      const value = (j) => t.get(j) ?? -Infinity;
      $(".say").textContent = `${t.order}. Press an orange or blue piece to bring that job’s crowd onto the floor.`;
      $(".all").innerHTML = [...jobs]
        .sort((x, y) => value(y) - value(x) || x.name.localeCompare(y.name))
        .map((j) => `<li><a href="#job-${j.id}">${esc(j.name)}</a><span>${t.text(j)}</span><div class="put">${[0, 1].map((k) => `<button data-put="${j.id}" data-side="${k}" aria-pressed="${saved.picks[k] === j.id}">Put ${esc(j.name)} on the ${k ? "blue" : "orange"} side</button>`).join("")}</div></li>`)
        .join("");
      $(".foot").innerHTML = `${t.from({})} Some figures are estimated from a wider group of jobs. Open a job to check.`;
    };
    fill(topic);
    stand(both());
    mount({ picture: small(both), index: topic, show: (i) => stand(both(), i), commit: (i) => fill((topic = i)) });
    finder($(".read .finder"), (id) => (location.hash = "job-" + id));
  },

  job(id) {
    const j = job[id];
    if (!j) return pages.jobs();
    const side = saved.picks[1] === id ? 1 : 0;
    const two = side ? [null, j] : [j, null];
    const said = (t) => {
      if (t.get(j) === null) return "This figure is not published";
      const others = jobs.filter((o) => o !== j && t.get(o) !== null);
      const low = others.filter((o) => t.get(o) < t.get(j)).length;
      return low ? `${t.alone} ${low === others.length ? `all ${low}` : `${low} of ${others.length}`} other jobs` : t.least;
    };
    main.innerHTML = `
      <div class="beside mid"><div class="read">
        <h1 class="${long(j.name)}">${esc(j.name)}</h1>
        <p class="intro">${esc(j.intro ?? noGuide)}</p>
        <div class="acts">${j.intro ? `<button class="act" data-plan="${j.id}">Plan this career</button>` : ""}<a class="act quiet" href="#home" data-against>Compare this job</a></div>
        ${glass("Which figure to show")}
        <div class="fact" aria-live="polite"></div>
      </div><aside class="floor"><div class="slot"></div><div class="note">${key()}</div></aside></div>
      <div class="rest">
        ${j.past.length ? `<section><h2>Pay since 2007, after inflation</h2><div class="line-box"></div><p class="src">${source.past()}</p></section>` : ""}
        ${
          j.intro
            ? `<section class="two">
          <div><h2>What you would do</h2>${list(j.days)}</div>
          <div><h2>Skills to practise</h2>${list(j.skills)}</div>
          <div><h2>Courses to look at</h2><ul>${j.courses.map(([a, b, c]) => `<li>${link(c, b)}, ${esc(a)}</li>`).join("")}</ul></div>
          <div><h2>Close to this job</h2><ul>${j.near.map((n) => `<li><a href="#job-${n}">${esc(job[n].name)}</a>, ${gbp(job[n].pay)}</li>`).join("")}</ul></div>
        </section>`
            : ""
        }
      </div>`;
    const fill = (i, first) => {
      const t = topics[i];
      const html = `<div>${num(t.text(j), t.cap)}</div><div><h2>${said(t)}</h2><p>${t.get(j) === null ? "" : t.note([j])}</p><p class="src">${t.from(j)}</p></div>`;
      first === true ? ($(".fact").innerHTML = html) : swapIn($(".fact"), html);
      stand(two, i);
    };
    fill(topic, true);
    mount({ picture: small(() => two), index: topic, show: fill, commit: (i) => (topic = i) });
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
    const best = () => (interests().length ? matches().slice(0, 2).map((m) => m.job) : [null, null]);
    const closest = () => {
      const two = best();
      $(".floor .who").outerHTML = two[0] ? names(two) : `<div class="who"></div>`;
      $(".floor .say").textContent = two[0] ? "The two closest jobs so far." : "This is you. Answer a question and the two closest jobs join you.";
      if (two[0]) return stand(two, 0);
      $(".floor .key").hidden = true;
      crowd.show($(".floor"), $(".floor .slot"), "plan", two, { done: 0.5 });
    };
    const fill = (i) => {
      const q = DATA.quiz[i];
      $(".ask").innerHTML = `<h1>${esc(q.title)}</h1><p class="intro">Question ${i + 1} of ${total}. This is a way to explore, not a tested assessment.</p>
        <div class="opts">${q.options.map((o, k) => `<button data-answer="${k}" aria-pressed="${saved.answers[q.id] === k}"><b>${esc(o.text)}</b>${esc(o.detail)}</button>`).join("")}</div>`;
      $$("[data-answer]").forEach((b) => b.addEventListener("click", () => {
        saved.answers[q.id] = +b.dataset.answer;
        save();
        location.hash = "quiz-" + (i + 1);
      }));
    };
    // The next question arrives on the same page, so the glass can slide to it.
    if ($(".ask", main) && row) {
      closest();
      row.refresh();
      row.choose(now);
      return fill(now);
    }
    main.innerHTML = `
      <div class="beside quiz"><div class="read"><div class="ask"></div>
        ${rowHtml("Question", DATA.quiz.map((_, i) => String(i + 1)), "many")}
        <p class="src">A dark piece marks each question you have answered. Slide the glass to go back to one.</p>
      </div><aside class="floor"><div class="who"></div><div class="slot"></div><div class="note">${key()}<p class="say"></p></div></aside></div>`;
    fill(now);
    closest();
    mount({
      index: now, show: fill,
      picture: (i, w, h) => (saved.answers[DATA.quiz[i].id] === undefined ? null : crowd.you(w, h)),
      commit: (i) => history.replaceState(null, "", "#quiz-" + i),
    });
  },

  result() {
    const best = matches();
    const two = [best[0].job, best[1].job];
    main.innerHTML = `
      <div class="beside mid result"><div class="read">
        <h1>These two fit your answers best</h1>
        <div class="two fits">${two.map((j, i) => `<div><h2>${pin(i)}<a href="#job-${j.id}">${esc(j.name)}</a></h2>${num(String(best[i].fit), "interest score out of 100")}</div>`).join("")}</div>
        <p class="intro">Avenir compared your answers with ${guided.length} jobs that have a study guide.</p>
        <div class="acts"><button class="act" data-duel>Compare these two</button><button class="act quiet" data-again>Start again</button></div>
        ${glass("What the crowds show")}
        <p class="src" aria-live="polite"></p>
        <h2 class="also">Next closest</h2>
        <ul class="all">${best.slice(2, 7).map(({ job: j, fit }) => `<li><a href="#job-${j.id}">${esc(j.name)}</a><span>${fit} out of 100</span></li>`).join("")}</ul>
      </div><aside class="floor"><div class="slot"></div><div class="note">${key()}</div></aside></div>`;
    const fill = (i) => {
      $(".row + .src").innerHTML = topics[i].from(...two);
      stand(two, i);
    };
    fill(topic);
    mount({ picture: small(() => two), index: topic, show: fill, commit: (i) => (topic = i) });
    $("[data-duel]").addEventListener("click", () => {
      saved.picks = two.map((j) => j.id);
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
    row?.end();
    const j = job[saved.plan];
    const floor = (note) => `<aside class="floor"><div class="slot"></div><div class="note">${key()}<p>${note}</p></div></aside>`;
    const walk = (two, done) => {
      const slot = $(".floor .slot");
      $(".floor .key").hidden = !two.some((j) => j?.jobs);
      crowd.show($(".floor"), slot, "plan", two, { done, after: topics[0].label(slot, two) });
    };
    if (!j) {
      main.innerHTML = `<div class="beside"><div class="read"><h1>No plan yet</h1><p class="intro">Open a job and press Plan this career. Your plan then shows what to do first.</p><div class="acts"><a class="act" href="#home">Compare two jobs</a><a class="act quiet" href="#jobs">See all jobs</a></div></div>${floor("The dark piece is you.")}</div>`;
      return walk([null, null], 0.5);
    }
    const two = saved.picks[1] === j.id ? [null, j] : [j, null];
    const done = () => j.steps.filter((_, i) => saved.done.includes(`${j.id}.${i}`)).length / j.steps.length;
    main.innerHTML = `
      <div class="beside mid"><div class="read">
        <h1 class="${long(j.name)}">${esc(j.name)}</h1>
        <p class="intro">Your plan, saved in this browser only.</p>
        <h2 class="also">Do these first</h2>
        <ol class="steps">${j.steps.map((s, i) => `<li><label><input type="checkbox" data-step="${j.id}.${i}" ${saved.done.includes(`${j.id}.${i}`) ? "checked" : ""}><span>${esc(s)}</span></label></li>`).join("")}</ol>
      </div>${floor("The dark piece is you. Each step you tick moves it closer to the crowd.")}</div>
      <div class="rest"><section class="two">
        <div><h2>Try the work</h2><ul>${j.tries.map(([a, b, c]) => `<li>${link(c, a)}<br>${esc(b)}</li>`).join("")}</ul></div>
        <div><h2>Courses to look at</h2><ul>${j.courses.map(([a, b, c]) => `<li>${link(c, b)}, ${esc(a)}</li>`).join("")}</ul><p class="src gap">Examples, not rankings. Check dates and entry requirements on each site.</p>
        <div class="acts"><a class="act quiet" href="#job-${j.id}">See the figures</a><button class="act quiet" data-clear>Remove this plan</button></div></div>
      </section></div>`;
    walk(two, done());
    $$("[data-step]").forEach((box) =>
      box.addEventListener("change", () => {
        saved.done = saved.done.filter((d) => d !== box.dataset.step);
        if (box.checked) saved.done.push(box.dataset.step);
        save();
        walk(two, done());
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
  const next = both().map((j) => j.id);
  if (next[1 - side] === id) next.reverse();
  else next[side] = id;
  saved.picks = next;
  save();
  if ($(".stage")) {
    fillPair();
    fillHome(topic);
  } else {
    $$("[data-put]").forEach((b) => b.setAttribute("aria-pressed", next[b.dataset.side] === b.dataset.put));
    $(".floor .who").outerHTML = names(both());
    stand(both());
  }
  row?.refresh();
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
