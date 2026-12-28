import { clamp, type Rect } from "./arrangements";

/** The optics: one small canvas that travels with the glass. The floor under it is painted flat
 *  into a texture, and the shader bends that through a thick slab with a rounded shoulder. */
const SLAB = `
precision highp float;
uniform sampler2D uUnder; uniform vec2 uSize, uHalf; uniform float uRatio, uRadius, uDepth, uLift;
float edge(vec2 p){ vec2 q=abs(p)-uHalf+uRadius; return min(max(q.x,q.y),0.)+length(max(q,0.))-uRadius; }
vec3 under(vec2 p){ return texture2D(uUnder,clamp(p/uSize,0.,1.)).rgb; }
void main(){
  vec2 p=vec2(gl_FragCoord.x/uRatio,uSize.y-gl_FragCoord.y/uRatio), centre=p-.5*uSize;
  float outside=edge(centre), cover=clamp(.5-outside*uRatio,0.,1.);
  // A tight contact shadow and a wider one that grows when the glass is picked up.
  float tight=exp(-max(edge(centre-vec2(0.,3.)),0.)/4.), wide=exp(-max(edge(centre-vec2(0.,8.+6.*uLift)),0.)/(12.+5.*uLift));
  vec2 margin=min(p,uSize-p); float fade=smoothstep(0.,34.,min(margin.x,margin.y));
  float shade=(.12*tight+.15*wide)*fade;
  if(cover<=0.){ gl_FragColor=vec4(0.,0.,0.,shade); return; }
  vec2 h=vec2(.75,0.);
  vec2 outward=vec2(edge(centre+h.xy)-edge(centre-h.xy),edge(centre+h.yx)-edge(centre-h.yx)); outward/=max(length(outward),1e-4);
  // The middle is a gentle magnifier. The shoulder gathers in what lies beyond the edge, so lines curl round the rim.
  float inward=clamp(-outside/(uRadius*.92),0.,1.), shoulder=1.-sqrt(1.-(1.-inward)*(1.-inward)), dome=1.-inward;
  vec2 k=centre/uHalf, bend=normalize(k*k*k/uHalf+outward*1e-4);
  vec2 base=.5*uSize+centre/1.16, shift=bend*uDepth*(shoulder+.22*dome*dome);
  vec3 colour=vec3(under(base+shift*.86).r,under(base+shift).g,under(base+shift*1.14).b);
  float facing=dot(outward,vec2(-.5,-.866));
  colour=mix(colour,vec3(1.),.16*shoulder*max(facing,0.));
  colour*=1.-.16*shoulder*max(-facing,0.);
  // Light runs along a thin line just inside the edge, brightest top left, with its echo bottom right.
  float rim=smoothstep(1.7,.4,abs(-outside-1.6)), inner=smoothstep(1.6,.2,abs(-outside-uRadius*.2));
  colour=mix(colour,vec3(1.),rim*clamp(pow(max(facing,0.),1.2)+.75*pow(max(-facing,0.),2.)+.1,0.,1.));
  colour=mix(colour,vec3(1.),.5*inner*pow(max(facing,0.),7.));
  // A hairline so the edge also reads on white.
  colour*=1.-.3*smoothstep(1.2,0.,-outside);
  gl_FragColor=vec4(colour*cover,cover+shade*(1.-cover));
}`;
const WHOLE_CANVAS =
  "attribute vec2 aCorner; void main(){ gl_Position=vec4(aCorner,0.,1.); }";

/** Space around the glass for its shadow and its stretch. */
const MARGIN = 60;

export type GlassShape = {
  centreX: number;
  centreY: number;
  width: number;
  height: number;
  radius: number;
  depth: number;
  /** 0 at rest, 1 when it is held. */
  lift: number;
};
/** Paints what lies under the glass. `area` is the part that will be seen. */
export type PaintUnder = (
  context: CanvasRenderingContext2D,
  area: Rect,
) => void;

const wantsPlainGlass = () =>
  [
    "(prefers-reduced-transparency: reduce)",
    "(prefers-contrast: more)",
    "(forced-colors: active)",
  ].some((query) => matchMedia(query).matches);

function createShader(gl: WebGLRenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, WHOLE_CANVAS],
    [gl.FRAGMENT_SHADER, SLAB],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "aCorner");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const triangle = new Float32Array([-1, -1, 3, -1, -1, 3]);
  gl.bufferData(gl.ARRAY_BUFFER, triangle, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [setting, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, setting, value);
  const at = (name: string) => gl.getUniformLocation(program, name);
  return {
    size: at("uSize"),
    half: at("uHalf"),
    ratio: at("uRatio"),
    radius: at("uRadius"),
    depth: at("uDepth"),
    lift: at("uLift"),
  };
}

/** The one glass of the app. It moves from row to row with its canvas. */
class Glass {
  readonly canvas = document.createElement("canvas");
  private under = document.createElement("canvas");
  private ink = this.under.getContext("2d", { alpha: false });
  private gl = wantsPlainGlass()
    ? null
    : this.canvas.getContext("webgl", {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
      });
  private uniforms = this.gl && createShader(this.gl);
  private ratio = 1;
  private fineness = 2;
  private width = 0;
  private height = 0;
  private onChange: (() => void) | null = null;

  constructor() {
    this.canvas.setAttribute("aria-hidden", "true");
    this.canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      this.uniforms = null;
      this.onChange?.();
    });
    this.canvas.addEventListener("webglcontextrestored", () => {
      this.uniforms = this.gl && createShader(this.gl);
      this.onChange?.();
    });
  }

  /** False means the row shows a plain ring instead. */
  get works() {
    return this.uniforms !== null && this.ink !== null;
  }

  /** Lays the glass on a row. `onChange` runs when it breaks or comes back. */
  layOn(holder: HTMLElement, onChange: () => void) {
    this.onChange = onChange;
    holder.append(this.canvas);
    return () => {
      if (this.onChange !== onChange) return;
      this.onChange = null;
      this.canvas.remove();
    };
  }

  resize(glassWidth: number, glassHeight: number) {
    const width = glassWidth + 2 * MARGIN;
    const height = glassHeight + 2 * MARGIN;
    this.ratio = Math.min(devicePixelRatio || 1, 2.5);
    this.fineness = clamp(this.ratio * 1.4, 2, 3);
    this.canvas.width = Math.round(width * this.ratio);
    this.canvas.height = Math.round(height * this.ratio);
    this.width = this.canvas.width / this.ratio;
    this.height = this.canvas.height / this.ratio;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.under.width = Math.round(width * this.fineness);
    this.under.height = Math.round(height * this.fineness);
  }

  draw(shape: GlassShape, paintUnder: PaintUnder) {
    const { gl, ink, uniforms, width, height, fineness } = this;
    if (!gl || !ink || !uniforms) return;
    const x = shape.centreX - width / 2;
    const y = shape.centreY - height / 2;
    this.canvas.style.transform = `translate3d(${x}px,${y}px,0)`;
    ink.setTransform(fineness, 0, 0, fineness, -x * fineness, -y * fineness);
    paintUnder(ink, { x, y, width, height });
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      this.under,
    );
    gl.uniform2f(uniforms.size, width, height);
    gl.uniform2f(uniforms.half, shape.width / 2, shape.height / 2);
    gl.uniform1f(uniforms.ratio, this.ratio);
    gl.uniform1f(uniforms.radius, shape.radius);
    gl.uniform1f(uniforms.depth, shape.depth);
    gl.uniform1f(uniforms.lift, shape.lift);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

let onlyGlass: Glass | null = null;
export const getGlass = () => (onlyGlass ??= new Glass());
