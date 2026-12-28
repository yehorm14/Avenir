import {
  arrange,
  clamp,
  type Arrangement,
  type Topic,
  type View,
} from "./arrangements";
import { createCamera, PIECE_HEIGHT, TILT_COS } from "./camera";
import { paintFlat } from "./flatPainter";
import { pieceCount, type JobPair } from "./job";
import { Motion } from "./motion";
import { createPainter, type PaintOptions } from "./painter";
import { BLUE, DARK, ORANGE, toneOf, type Scene } from "./pieces";

export type Ask = { topic: Topic; jobs: JobPair; done: number };
/** What stands where now, for the labels. */
export type Placed = { arrangement: Arrangement; view: View; jobs: JobPair };
/** "moving": 3D that can be pushed. "still": 3D shown finished. "flat": no WebGL. */
export type StageMode = "moving" | "still" | "flat";

type Host = {
  /** The canvas fills this element, and it is what a finger pushes on. */
  floor: HTMLElement;
  /** The clear area inside the floor that the pieces may use. */
  slot: HTMLElement;
  /** Holds the canvas. */
  holder: HTMLElement;
  onPlaced: (placed: Placed | null) => void;
};

const SMALLEST = 40;
const LABELS_WAIT = 1.15;

const wantsStillness = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

const newCanvas = () => document.createElement("canvas");

/** The one big crowd of the app. It moves from page to page with its canvas,
 *  so there is one WebGL context and the pieces walk from one answer to the next. */
class Crowd {
  private painter = createPainter();
  private canvas = this.dress(this.painter?.canvas ?? newCanvas());
  private motion = new Motion();
  private host: Host | null = null;
  private stopWatching: (() => void) | null = null;
  private ask: Ask | null = null;
  private view: View | null = null;
  private arrangement: Arrangement | null = null;
  private frame = 0;
  private painting = 0;
  private stroke = 0;
  private lastFrame = 0;
  private quietFrames = 0;
  private slowFrames = 0;
  private tooSlow = false;
  private inSight = true;
  private repaintQueued = false;
  private listeners = new Set<() => void>();

  constructor() {
    this.canvas.addEventListener("webglcontextlost", () => this.goFlat());
    matchMedia("(prefers-reduced-motion: reduce)").addEventListener(
      "change",
      this.announce,
    );
    this.publishIcons();
  }

  mode = (): StageMode => {
    if (!this.painter) return "flat";
    return this.tooSlow || wantsStillness() ? "still" : "moving";
  };
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  private announce = () => this.listeners.forEach((listener) => listener());

  /** Moves the crowd into a page. Returns the way out. */
  enter(host: Host) {
    this.stopWatching?.();
    this.host = host;
    this.inSight = true;
    host.holder.append(this.canvas);

    const sizes = new ResizeObserver(() => this.sizeChanged());
    sizes.observe(host.floor);
    sizes.observe(host.slot);
    const sight = new IntersectionObserver((entries) => {
      this.inSight = entries[entries.length - 1].isIntersecting;
      if (!this.inSight && this.frame) this.settle();
    });
    sight.observe(host.floor);

    const listening = new AbortController();
    const options = { passive: true, signal: listening.signal };
    const push = (event: PointerEvent) => this.pointerPush(event);
    host.floor.addEventListener("pointermove", push, options);
    host.floor.addEventListener("pointerdown", push, options);
    host.floor.addEventListener(
      "pointercancel",
      () => this.motion.liftFinger(),
      options,
    );

    this.stopWatching = () => {
      listening.abort();
      sizes.disconnect();
      sight.disconnect();
      this.stopFrames();
      this.canvas.remove();
      this.stopWatching = null;
      this.host = this.view = null;
    };
    return () => {
      if (this.host === host) this.stopWatching?.();
    };
  }

  /** Pieces already on the floor walk to the new arrangement. */
  show(ask: Ask) {
    this.ask = ask;
    this.layOut(true);
  }

  /** A finished small picture of an arrangement: fewer pieces, same ratio. */
  picture(topic: Topic, jobs: JobPair, width: number, height: number) {
    const clear = { x: 6, y: 6, width: width - 24, height: height - 12 };
    const view: View = { width, height, clear, small: true };
    const [orange, blue] = [pieceCount(jobs[0]), pieceCount(jobs[1])];
    const share = Math.min(
      1,
      clamp(width / 3.6, 16, 32) / Math.max(orange, blue, 1),
    );
    const fewer = (count: number) =>
      count && Math.max(1, Math.round(count * share));
    const { scale, spots, blocks, lineZ } = arrange(
      topic,
      view,
      [fewer(orange), fewer(blue)],
      jobs,
    );
    const pieces = ([ORANGE, BLUE] as const).flatMap((side) =>
      spots[side].map(([x, z], i) => ({
        x,
        y: blocks?.[side].height ?? 0,
        z,
        lift: 0,
        colour: side,
        tone: toneOf(i, side),
      })),
    );
    return this.photograph({ width, height, scale, pieces, blocks, lineZ });
  }

  /** The dark piece on its own. */
  pictureOfYou(width: number, height: number) {
    return this.photograph({
      width,
      height,
      scale: Math.min(width * 0.62, height * 0.56),
      pieces: [{ x: 0, y: 0, z: 0.5, lift: 0, colour: DARK }],
    });
  }

  /** One slow stroke through the middle of the crowd. */
  sweep() {
    cancelAnimationFrame(this.stroke);
    const start = performance.now();
    const go = (now: number) => {
      const part = (now - start) / 900;
      if (part > 1 || !this.view) return;
      this.pushAt(part, 0.55 + 0.12 * Math.sin(part * 9));
      this.stroke = requestAnimationFrame(go);
    };
    this.stroke = requestAnimationFrame(go);
  }

  /** Pushes at a place in the clear area, both numbers from 0 to 1. */
  pushAt(across: number, down: number) {
    if (!this.view) return;
    const { x, y, width, height } = this.view.clear;
    this.push(x + width * across, y + height * down);
  }

  private pointerPush(event: PointerEvent) {
    if (!this.host || !(event.target instanceof Element)) return;
    if (
      event.target.closest("a, button, input, select, textarea, [role=listbox]")
    )
      return;
    const floor = this.host.floor.getBoundingClientRect();
    const halfPiece = (this.motion.scale * PIECE_HEIGHT * TILT_COS) / 2;
    this.push(
      event.clientX - floor.left,
      event.clientY - floor.top - halfPiece,
    );
  }

  private push(screenX: number, screenY: number) {
    if (!this.view || this.mode() !== "moving") return;
    const { width, height } = this.view;
    const camera = createCamera(width, height, this.motion.scale);
    this.motion.push(camera.floorAt(screenX, screenY));
    this.wake();
  }

  private measure(): View | null {
    if (!this.host) return null;
    const floor = this.host.floor.getBoundingClientRect();
    const slot = this.host.slot.getBoundingClientRect();
    if (slot.width < SMALLEST || slot.height < SMALLEST) return null;
    return {
      width: floor.width,
      height: floor.height,
      clear: {
        x: slot.left - floor.left,
        y: slot.top - floor.top,
        width: slot.width,
        height: slot.height,
      },
    };
  }

  private sizeChanged() {
    const now = this.measure();
    const before = this.view;
    if (!now && !before) return;
    const near = (a: number, b: number) => Math.abs(a - b) < 1;
    const same =
      now &&
      before &&
      near(now.width, before.width) &&
      near(now.height, before.height) &&
      near(now.clear.y, before.clear.y) &&
      near(now.clear.height, before.clear.height);
    if (!same) this.layOut(false);
  }

  private layOut(restart: boolean) {
    if (!this.host || !this.ask) return;
    this.view = this.measure();
    // With no room there is nothing true to show, so show nothing.
    this.canvas.style.visibility = this.view ? "" : "hidden";
    if (!this.view) {
      this.stopFrames();
      this.host.onPlaced(null);
      return;
    }
    const { topic, jobs, done } = this.ask;
    const { clear } = this.view;
    this.arrangement = arrange(
      topic,
      this.view,
      [pieceCount(jobs[0]), pieceCount(jobs[1])],
      jobs,
      done,
    );
    this.motion.arrange(this.arrangement, jobs, this.view, restart);
    // Words above and below the clear area are never crossed by a moving piece.
    this.canvas.style.setProperty("--from", `${clear.y}px`);
    this.canvas.style.setProperty("--to", `${clear.y + clear.height}px`);
    this.host.onPlaced({
      arrangement: this.arrangement,
      view: this.view,
      jobs,
    });
    this.quietFrames = 0;
    if (this.mode() === "moving" && this.inSight) this.wake();
    else this.settle();
  }

  /** Finishes the arrangement at once and stops drawing. */
  private settle() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.motion.settle();
    this.markMoving(false);
    // Several changes in one go need only one picture.
    this.painting ||= requestAnimationFrame(() => {
      this.painting = 0;
      this.draw();
    });
  }

  private stopFrames() {
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this.painting);
    cancelAnimationFrame(this.stroke);
    this.frame = this.painting = 0;
    this.markMoving(false);
  }

  private markMoving(moving: boolean) {
    this.host?.floor.toggleAttribute("data-moving", moving);
  }

  private wake() {
    if (this.frame) return;
    this.lastFrame = 0;
    this.slowFrames = 0;
    this.markMoving(this.motion.clock < LABELS_WAIT);
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.frame = 0;
    if (!this.view) return;
    const passed = this.lastFrame ? (now - this.lastFrame) / 1000 : 1 / 60;
    this.lastFrame = now;
    // A machine that cannot keep up gets finished arrangements from now on.
    this.slowFrames = passed > 0.11 && passed < 3 ? this.slowFrames + 1 : 0;
    if (this.slowFrames > 5) {
      this.tooSlow = true;
      this.announce();
      return this.settle();
    }
    let busy = false;
    for (let left = Math.min(passed, 0.05); left > 0.0005; left -= 1 / 60)
      busy = this.motion.step(Math.min(left, 1 / 60), this.view) || busy;
    this.quietFrames = busy ? 0 : this.quietFrames + 1;
    if (this.quietFrames > 2 || this.motion.overdue) return this.settle();
    this.draw();
    this.markMoving(this.motion.clock < LABELS_WAIT);
    this.frame = requestAnimationFrame(this.tick);
  };

  private draw() {
    if (!this.view) return;
    const scene: Scene = {
      width: this.view.width,
      height: this.view.height,
      scale: this.motion.scale,
      pieces: this.motion.drawn(),
      blocks: this.motion.drawnBlocks,
      lineZ: this.arrangement?.lineZ,
    };
    if (this.painter) this.painter.paint(scene);
    else paintFlat(this.canvas, scene);
  }

  private photograph(scene: Scene, options: PaintOptions = { ratio: 2.5 }) {
    const picture = newCanvas();
    if (!this.painter) {
      paintFlat(picture, scene);
      return picture;
    }
    const { canvas } = this.painter;
    this.painter.paint(scene, options);
    picture.width = canvas.width;
    picture.height = canvas.height;
    picture.getContext("2d")?.drawImage(canvas, 0, 0);
    this.repaintSoon();
    return picture;
  }

  /** The small pictures borrow the big canvas. This gives it back before the next frame is shown. */
  private repaintSoon() {
    if (this.repaintQueued) return;
    this.repaintQueued = true;
    queueMicrotask(() => {
      this.repaintQueued = false;
      this.draw();
    });
  }

  /** One piece of each colour, taken by the same camera, for keys and headings. */
  private publishIcons() {
    for (const [colour, name] of [
      [ORANGE, "orange"],
      [BLUE, "blue"],
      [DARK, "dark"],
    ] as const) {
      const size = this.painter ? 120 : 60;
      const icon = this.photograph(
        {
          width: size,
          height: size,
          scale: size * 0.7,
          pieces: [{ x: 0, y: -0.55, z: 0, lift: 0, colour }],
        },
        { ratio: 1, transparent: true },
      );
      document.documentElement.style.setProperty(
        `--piece-${name}`,
        `url(${icon.toDataURL()})`,
      );
    }
  }

  private goFlat() {
    this.painter = null;
    const lost = this.canvas;
    this.canvas = this.dress(newCanvas());
    lost.replaceWith(this.canvas);
    this.publishIcons();
    this.layOut(false);
    this.announce();
  }

  private dress(canvas: HTMLCanvasElement) {
    canvas.className = "stage-scene";
    canvas.setAttribute("aria-hidden", "true");
    return canvas;
  }
}

let onlyCrowd: Crowd | null = null;
export const getCrowd = () => (onlyCrowd ??= new Crowd());
