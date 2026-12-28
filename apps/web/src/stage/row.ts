import { clamp } from "./arrangements";
import { getGlass, type PaintUnder } from "./glass";
import { FLOOR_COLOUR, INK_COLOUR } from "./pieces";

export type Picture = (
  index: number,
  width: number,
  height: number,
) => HTMLCanvasElement | null;

export type RowParts = {
  root: HTMLElement;
  /** The outline of the glass: what the hand sees as the thing to hold, and the ring without WebGL. */
  pane: HTMLElement;
  glassHolder: HTMLElement;
  labels: HTMLLabelElement[];
};
export type RowEvents = {
  picture: Picture;
  /** Runs as the glass passes over a choice. */
  onPass: (index: number) => void;
  /** Runs when a choice is made. */
  onChoose: (index: number) => void;
};
export type Row = {
  /** Slides the glass to a choice that was made elsewhere. */
  choose(index: number): void;
  /** Takes the small pictures again. */
  refresh(): void;
  end(): void;
};

type Hold = {
  pointerId: number;
  startX: number;
  startY: number;
  /** Where the hand is, inside the row. */
  x: number;
  /** Distance between the hand and the middle of the glass. */
  grip: number;
  startedOnGlass: boolean;
  startIndex: number;
  dragging: boolean;
  recent: { time: number; x: number }[];
};

const PICK_UP = 5;
const CLICK_AFTER_DRAG = 400;
const FASTEST = 4000;

/** Moves a value towards its goal like a weight on a spring. */
function spring(
  value: number,
  speed: number,
  goal: number,
  seconds: number,
  period: number,
  damping: number,
): [number, number] {
  const stiffness = 6.2832 / period;
  const next =
    speed +
    (stiffness * stiffness * (goal - value) - 2 * damping * stiffness * speed) *
      seconds;
  return [value + next * seconds, next];
}

/** Past the ends the glass follows the hand less and less. */
const softStop = (over: number) => (over * 40) / (40 + Math.abs(over));

let hasArrived = false;

/** Puts the glass on a group of radio buttons. The buttons work without it. */
export function createRow(
  { root, pane, glassHolder, labels }: RowParts,
  events: RowEvents,
  startIndex: number,
): Row {
  const glass = getGlass();
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const inputs = labels.map((label) => label.querySelector("input")!);
  const words = labels.map((label) => label.querySelector("b")!);
  const frames = labels.map((label) =>
    label.querySelector<HTMLElement>(".glass-picture")!,
  );

  let cells: { x: number; y: number; width: number; height: number }[] = [];
  let texts: {
    text: string;
    font: string;
    spacing: string;
    x: number;
    middleY: number;
  }[] = [];
  let pictures: ({
    canvas: HTMLCanvasElement;
    x: number;
    y: number;
    width: number;
    height: number;
  } | null)[] = [];
  let size = { width: 0, height: 0, y: 0, radius: 0, depth: 0 };
  let x = 0;
  let speed = 0;
  let lift = 0;
  let liftSpeed = 0;
  let current = startIndex;
  let hold: Hold | null = null;
  let draggedAt = 0;
  let frame = 0;
  let lastFrame = 0;
  let ended = false;

  const centreOf = (index: number) => cells[index].x + cells[index].width / 2;
  const nearestTo = (place: number) =>
    cells.reduce(
      (best, _, i) =>
        Math.abs(centreOf(i) - place) < Math.abs(centreOf(best) - place)
          ? i
          : best,
      0,
    );
  const pass = (index: number) => {
    if (index === current) return;
    current = index;
    events.onPass(index);
  };

  const takePictures = () => {
    pictures = frames.map((element, i) => {
      const { offsetWidth: width, offsetHeight: height } = element;
      const canvas = width && height ? events.picture(i, width, height) : null;
      element.replaceChildren(...(canvas ? [canvas] : []));
      return (
        canvas && {
          canvas,
          x: cells[i].x + element.offsetLeft,
          y: cells[i].y + element.offsetTop,
          width,
          height,
        }
      );
    });
  };

  const measure = () => {
    const box = root.getBoundingClientRect();
    if (ended || !box.width) return;
    root.toggleAttribute("data-plain", !glass.works);
    cells = labels.map((label) => {
      const cell = label.getBoundingClientRect();
      return {
        x: cell.left - box.left,
        y: cell.top - box.top,
        width: cell.width,
        height: cell.height,
      };
    });
    const styles = getComputedStyle(root);
    const length = (name: string) => parseFloat(styles.getPropertyValue(name));
    const over = length("--over");
    const width = cells[0].width + 2 * over;
    const height = cells[0].height + 2 * over;
    const resized = width !== size.width || height !== size.height;
    size = {
      width,
      height,
      y: cells[0].y - over,
      radius: length("--round"),
      depth: length("--deep"),
    };
    pane.style.width = `${width}px`;
    pane.style.height = `${height}px`;
    pane.style.top = `${size.y}px`;
    texts = words.map((word) => {
      const style = getComputedStyle(word);
      const place = word.getBoundingClientRect();
      return {
        text: word.textContent ?? "",
        font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
        spacing: style.letterSpacing === "normal" ? "0px" : style.letterSpacing,
        x: place.left - box.left,
        middleY: place.top - box.top + place.height / 2,
      };
    });
    glass.resize(width, height);
    if (resized) takePictures();
    if (!hold && (resized || !frame)) {
      x = centreOf(current);
      speed = 0;
    }
    paint();
  };

  /** What lies under the glass: the floor, the small crowds and their names. */
  const paintUnder: PaintUnder = (context, area) => {
    context.fillStyle = FLOOR_COLOUR;
    context.fillRect(area.x, area.y, area.width, area.height);
    for (const picture of pictures)
      if (
        picture &&
        picture.x < area.x + area.width &&
        picture.x + picture.width > area.x
      )
        context.drawImage(
          picture.canvas,
          picture.x,
          picture.y,
          picture.width,
          picture.height,
        );
    context.fillStyle = INK_COLOUR;
    for (const { text, font, spacing, x: left, middleY } of texts) {
      context.font = font;
      if ("letterSpacing" in context) context.letterSpacing = spacing;
      const { fontBoundingBoxAscent, fontBoundingBoxDescent } =
        context.measureText(text);
      context.fillText(
        text,
        left,
        middleY + (fontBoundingBoxAscent - fontBoundingBoxDescent) / 2,
      );
    }
  };
  const paint = () => {
    const stretch = Math.min(Math.abs(speed) / 9000, 0.1);
    const width = size.width * (1 + stretch * 0.9) + lift * 6;
    const height = size.height * (1 - stretch * 0.8) + lift * 6;
    pane.style.transform = `translate3d(${x - size.width / 2}px,0,0)`;
    glass.draw(
      {
        centreX: x,
        centreY: size.y + size.height / 2,
        width,
        height,
        radius: Math.min(size.radius, height / 2, width / 2),
        depth: size.depth,
        lift,
      },
      paintUnder,
    );
  };

  /** The glass stays under the hand, with a soft stop at both ends. */
  const followHand = (held: Hold, seconds: number) => {
    if (!held.startedOnGlass) held.grip *= Math.exp(-seconds * 16);
    const first = centreOf(0);
    const last = centreOf(cells.length - 1);
    const wanted = held.x - held.grip;
    const inside = clamp(wanted, first, last);
    const next = inside + softStop(wanted - inside);
    speed += ((next - x) / seconds - speed) * Math.min(1, seconds * 14);
    x = next;
    pass(nearestTo(next));
    const closingIn = !held.startedOnGlass && Math.abs(held.grip) > 0.3;
    return closingIn || Math.abs(speed) > 4;
  };

  const tick = (now: number) => {
    frame = 0;
    const seconds = clamp((now - lastFrame) / 1000, 0.001, 0.1);
    lastFrame = now;
    const held = hold?.dragging ? hold : null;
    if (reducedMotion.matches) {
      lift = speed = 0;
      x = held ? held.x : centreOf(current);
      if (held) pass(nearestTo(x));
      paint();
      return;
    }
    // Small steps, so a slow screen settles in the same time.
    const steps = Math.ceil(seconds / 0.006);
    let busy: boolean;
    if (held) busy = followHand(held, seconds);
    else {
      const goal = centreOf(current);
      for (let i = 0; i < steps; i++)
        [x, speed] = spring(x, speed, goal, seconds / steps, 0.4, 0.8);
      busy = Math.abs(x - goal) > 0.05 || Math.abs(speed) > 3;
      if (!busy) [x, speed] = [goal, 0];
    }
    const wantedLift = held ? 1 : 0;
    for (let i = 0; i < steps; i++)
      [lift, liftSpeed] = spring(
        lift,
        liftSpeed,
        wantedLift,
        seconds / steps,
        0.26,
        1,
      );
    if (Math.abs(lift - wantedLift) > 0.004) busy = true;
    else lift = wantedLift;
    paint();
    if (busy) wake();
  };
  const wake = () => {
    if (frame || ended || document.hidden || !cells.length) return;
    frame = requestAnimationFrame(tick);
  };
  const start = () => {
    if (!frame) lastFrame = performance.now() - 16;
    wake();
  };

  const pickUp = (held: Hold, event: PointerEvent, handX: number) => {
    held.dragging = true;
    held.grip = handX - x;
    root.setPointerCapture(event.pointerId);
    root.toggleAttribute("data-held", true);
  };

  const putDown = (keep: boolean, event?: PointerEvent) => {
    if (!hold || (event && event.pointerId !== hold.pointerId)) return;
    const held = hold;
    hold = null;
    root.toggleAttribute("data-held", false);
    if (!held.dragging) return;
    draggedAt = performance.now();
    if (!keep || !event) {
      pass(held.startIndex);
      start();
      return;
    }
    const first = held.recent[0];
    const last = held.recent[held.recent.length - 1];
    const thrown =
      last.time - first.time > 8 && event.timeStamp - last.time < 80
        ? ((last.x - first.x) / (last.time - first.time)) * 1000
        : 0;
    speed = clamp(thrown, -FASTEST, FASTEST);
    const index = nearestTo(held.x - held.grip + thrown * 0.1);
    pass(index);
    inputs[index].checked = true;
    start();
    if (index !== held.startIndex) events.onChoose(index);
  };

  const ending = new AbortController();
  const { signal } = ending;

  root.addEventListener(
    "change",
    (event) => {
      const index = inputs.indexOf(event.target as HTMLInputElement);
      if (index < 0) return;
      pass(index);
      start();
      events.onChoose(index);
    },
    { signal },
  );
  // A press does nothing by itself. Only a sideways move picks the glass up, so a scroll that starts here stays a scroll.
  root.addEventListener(
    "pointerdown",
    (event) => {
      draggedAt = 0;
      if (hold || !event.isPrimary || event.button !== 0 || !cells.length)
        return;
      const handX = event.clientX - root.getBoundingClientRect().left;
      hold = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        x: handX,
        grip: 0,
        startedOnGlass: Math.abs(handX - x) < size.width / 2,
        startIndex: current,
        dragging: false,
        recent: [],
      };
    },
    { signal },
  );
  window.addEventListener(
    "pointermove",
    (event) => {
      if (!hold || event.pointerId !== hold.pointerId) return;
      const handX = event.clientX - root.getBoundingClientRect().left;
      if (!hold.dragging) {
        const sideways = Math.abs(event.clientX - hold.startX);
        const upright = Math.abs(event.clientY - hold.startY);
        if (sideways < PICK_UP) return;
        if (event.pointerType !== "mouse" && upright > sideways) return;
        pickUp(hold, event, handX);
      }
      hold.x = handX;
      const { recent } = hold;
      recent.push({ time: event.timeStamp, x: handX });
      while (recent.length > 2 && event.timeStamp - recent[0].time > 90)
        recent.shift();
      start();
    },
    { signal },
  );
  window.addEventListener("pointerup", (event) => putDown(true, event), {
    signal,
  });
  window.addEventListener("pointercancel", (event) => putDown(false, event), {
    signal,
  });
  window.addEventListener("blur", () => putDown(false), { signal });
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") putDown(false);
    },
    { signal },
  );
  // The click that a browser sends after a drag must not choose again.
  root.addEventListener(
    "click",
    (event) => {
      const followsDrag =
        event.detail > 0 &&
        draggedAt > 0 &&
        performance.now() - draggedAt < CLICK_AFTER_DRAG;
      if (followsDrag) event.preventDefault();
      draggedAt = 0;
    },
    { signal, capture: true },
  );
  root.addEventListener("dragstart", (event) => event.preventDefault(), {
    signal,
  });
  document.addEventListener("visibilitychange", start, { signal });

  const liftGlass = glass.layOn(glassHolder, measure);
  const sizes = new ResizeObserver(measure);
  sizes.observe(root);
  inputs[startIndex].checked = true;
  measure();
  // On the first visit the glass slides into place, which shows that it can move.
  if (!hasArrived && !reducedMotion.matches && cells.length > 1) {
    x += cells[0].width * (startIndex ? -0.7 : 0.7);
    paint();
    start();
  }
  hasArrived = true;
  void document.fonts.ready.then(measure);

  return {
    choose(index) {
      if (index === current || hold?.dragging) return;
      current = index;
      inputs[index].checked = true;
      start();
    },
    refresh() {
      if (!cells.length) return;
      takePictures();
      paint();
    },
    end() {
      ended = true;
      ending.abort();
      sizes.disconnect();
      liftGlass();
      cancelAnimationFrame(frame);
      pane.removeAttribute("style");
    },
  };
}
