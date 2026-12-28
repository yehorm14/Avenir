import {
  createCamera,
  PIECE_HEIGHT,
  TILT_COS,
  TILT_SIN,
  type Camera,
  type FloorPoint,
} from "./camera";
import type { JobPair, StageJob } from "./job";

/** Every arrangement is worked out in screen pixels and then placed on the floor,
 *  so the pieces, their labels and the flat fallback always agree. */

export type Topic = "people" | "pay" | "growth" | "ai" | "plan";

export type Rect = { x: number; y: number; width: number; height: number };
export type View = {
  width: number;
  height: number;
  /** The part of the view that the pieces may use. */
  clear: Rect;
  /** Small pictures have no labels to leave room for. */
  small?: boolean;
};

export type Block = {
  left: number;
  right: number;
  back: number;
  front: number;
  height: number;
};

export type PayLane = {
  job: StageJob;
  /** Which of the two jobs this lane belongs to. */
  side: number;
  /** Null when no pay is published. */
  middleX: number | null;
  range: { lowX: number; highX: number } | null;
  pieces: number;
  frontY: number;
  depth: number;
};
export type GrowthMark = {
  side: number;
  middleX: number;
  width: number;
  frontY: number;
};
export type ScoreMark = {
  side: number;
  middleX: number;
  width: number;
  topY: number;
  score: number | null;
};

export type Labels =
  | { topic: "people" }
  | {
      topic: "pay";
      lanes: PayLane[];
      axisY: number;
      /** The pay at the left and right edges of the clear area. */
      payAtEdges: [number, number];
      xOfPay: (pay: number) => number;
    }
  | { topic: "growth"; marks: GrowthMark[]; lineY: number }
  | { topic: "ai"; marks: ScoreMark[]; frontY: number; fullHeight: number }
  | { topic: "plan" };

export type Arrangement = {
  /** Size of one unit in pixels. */
  scale: number;
  /** One spot for every piece of each job. */
  spots: [FloorPoint[], FloorPoint[]];
  labels: Labels;
  blocks?: [Block, Block];
  /** The floor line of the growth question. */
  lineZ?: number;
  /** Where the dark piece stands. */
  you?: FloorPoint;
};

type Counts = [number, number];

/** Space each piece takes in a tidy row, and from one row to the next. */
const COLUMN = 1.09;
const ROW = 1.24;
const PHONE = 600;

export const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

/** Rows of pieces between two screen edges, with the front row on the line `frontY`. */
function rowsOfPieces(
  camera: Camera,
  count: number,
  leftX: number,
  rightX: number,
  frontY: number,
  columns: number,
  fromTheRight = false,
): FloorPoint[] {
  const [start, z] = camera.floorAt(leftX, frontY);
  const cell = (camera.floorAt(rightX, frontY)[0] - start) / columns;
  return Array.from({ length: count }, (_, i) => {
    const column = i % columns;
    const row = Math.floor(i / columns);
    const place = fromTheRight ? columns - 1 - column : column;
    return [start + (place + 0.5) * cell, z - 0.5 - row * ROW];
  });
}

/** A standing crowd: an oval packed from the middle out, so its area is the number of people. */
function oval(count: number, squash: number): FloorPoint[] {
  const spots: { x: number; z: number; far: number }[] = [];
  const reach = Math.ceil(Math.sqrt(count) * 1.5) + 2;
  for (let column = -reach; column <= reach; column++)
    for (let row = -reach; row <= reach; row++) {
      const x = (column + (row & 1) / 2) * 1.24;
      const z = row * 1.08;
      spots.push({ x, z, far: x * x * squash + (z * z) / squash });
    }
  return spots
    .sort((a, b) => a.far - b.far)
    .slice(0, count)
    .map(({ x, z }, i) => [
      x + 0.15 * Math.sin(i * 7.3),
      z + 0.13 * Math.sin(i * 4.1),
    ]);
}

/** Radius of a round crowd of this many pieces. */
const crowdRadius = (count: number) => Math.sqrt((count * 1.34) / Math.PI);

/** Spots beyond the left (-1) or right (1) edge, for pieces that have no place in the answer. */
const offstage = (
  count: number,
  direction: number,
  view: View,
  scale: number,
): FloorPoint[] =>
  Array.from({ length: count }, (_, i) => [
    direction * (view.width / 2 / scale + 3 + (i % 9)),
    ((i * 0.7) % 14) - 4,
  ]);

const direction = (side: number) => (side ? 1 : -1);
const heightOnScreen = (rows: number, scale: number) =>
  rows * ROW * scale * TILT_SIN + PIECE_HEIGHT * scale * TILT_COS;

const eachSide = <T>(make: (side: 0 | 1) => T): [T, T] => [make(0), make(1)];

/** Two crowds, each on its own half. */
function people(view: View, counts: Counts, jobs: JobPair): Arrangement {
  const { clear } = view;
  const both = jobs[0] !== null && jobs[1] !== null;
  const room = both ? clear.width / 2 : clear.width;
  const stretch = clamp((room * 0.86) / (clear.height / TILT_SIN), 0.58, 1.7);
  const radius = crowdRadius(Math.max(...counts, 1));
  const scale = Math.min(
    (room * 0.95) / (2 * radius * Math.sqrt(stretch) + 1.4),
    clear.height / (2 * (radius / Math.sqrt(stretch)) * TILT_SIN + 2.4),
    view.width < PHONE ? 34 : 54,
  );
  const camera = createCamera(view.width, view.height, scale);
  const spots = eachSide((side) => {
    const across = both ? (side ? 0.75 : 0.25) : 0.5;
    const [x, z] = camera.floorAt(
      clear.x + clear.width * across,
      clear.y + clear.height / 2 + scale * 0.35,
    );
    return oval(counts[side], 1 / stretch).map((spot): FloorPoint => [
      spot[0] + x,
      spot[1] + z,
    ]);
  });
  return { scale, spots, labels: { topic: "people" } };
}

/** The lowest and highest pay to show, never closer together than £12,000. */
function payRange(jobs: JobPair): [number, number] {
  const known = jobs.flatMap((job) =>
    job?.pay == null
      ? []
      : [{ low: job.low ?? job.pay, high: job.high ?? job.pay }],
  );
  if (!known.length) return [0, 0];
  const low = Math.min(...known.map((job) => job.low));
  const high = Math.max(...known.map((job) => job.high));
  return high - low < 12000 ? [low - 6000, high + 6000] : [low, high];
}

/** The middle half of each crowd, spread between the published pay figures. */
function pay(view: View, counts: Counts, jobs: JobPair): Arrangement {
  const { clear, small } = view;
  const phone = view.width < PHONE;
  // Room for the longest pay label beside the crowd.
  const edge = small ? 4 : phone ? 72 : 108;
  const [lowest, highest] = payRange(jobs);
  const xOfPay = (amount: number) =>
    clear.x +
    edge +
    ((amount - lowest) / (highest - lowest || 1)) * (clear.width - 2 * edge);

  const labelHeight = small ? 0 : phone ? 26 : 34;
  const axisHeight = small ? 0 : 34;
  const laneGap = small ? 5 : 12;
  const emptyLane = small ? 0 : 34;

  const lanes = eachSide((side) => {
    const job = jobs[side];
    if (!job) return null;
    const middleX = job.pay === null ? null : xOfPay(job.pay);
    const range =
      middleX !== null && job.low !== null && job.high !== null
        ? { lowX: xOfPay(job.low), highX: xOfPay(job.high) }
        : null;
    const all = counts[side];
    const pieces =
      middleX === null
        ? 0
        : range && all
          ? Math.max(1, Math.round(all / 2))
          : all;
    return { job, side, middleX, range, pieces, below: Math.ceil(pieces / 2) };
  });
  type Lane = NonNullable<(typeof lanes)[number]>;

  // How many columns fit, and so how many rows a lane needs, at one scale.
  const fit = (lane: Lane, scale: number) => {
    if (!lane.pieces || lane.middleX === null)
      return { rows: 0, left: 1, right: 1 };
    if (!lane.range) {
      const columns = Math.max(1, Math.ceil(Math.sqrt(lane.pieces)));
      return {
        rows: Math.ceil(lane.pieces / columns),
        left: columns,
        right: columns,
      };
    }
    const columns = (width: number) =>
      Math.max(1, Math.floor((width - scale * 0.3) / (scale * 1.04)));
    const above = lane.pieces - lane.below;
    const left = Math.min(lane.below, columns(lane.middleX - lane.range.lowX));
    const right =
      Math.min(above, columns(lane.range.highX - lane.middleX)) || 1;
    return {
      rows: Math.ceil(Math.max(lane.below / left, above / right)),
      left,
      right,
    };
  };

  // A crowd without a pay range stands around one point and must not reach past the edge.
  const halfWidth = (lane: Lane, scale: number) =>
    lane.range || !lane.pieces
      ? 0
      : (fit(lane, scale).left * scale * COLUMN) / 2;
  const reachesOut = (lane: Lane | null, scale: number) =>
    lane !== null &&
    lane.middleX !== null &&
    Math.min(lane.middleX - clear.x, clear.x + clear.width - lane.middleX) <
      halfWidth(lane, scale);

  let scale = phone ? 22 : 40;
  let spare = 0;
  for (; scale > 3; scale -= 0.25) {
    const needed = lanes.reduce((sum, lane) => {
      if (!lane) return sum;
      const { rows } = fit(lane, scale);
      const depth = rows ? heightOnScreen(rows, scale) : emptyLane;
      return sum + depth + labelHeight + laneGap;
    }, axisHeight);
    if (
      needed <= clear.height &&
      (small || !lanes.some((lane) => reachesOut(lane, scale)))
    ) {
      spare = Math.min(40, (clear.height - needed) / 2);
      break;
    }
  }

  const camera = createCamera(view.width, view.height, scale);
  const drawn: PayLane[] = [];
  let y = clear.y;
  const spots = eachSide((side): FloorPoint[] => {
    const lane = lanes[side];
    if (!lane) return [];
    const { rows, left, right } = fit(lane, scale);
    const depth = rows ? heightOnScreen(rows, scale) : emptyLane;
    y += depth + spare * 0.6;
    const frontY = y;
    y += labelHeight + laneGap + spare * 0.4;
    const { job, middleX, range, pieces, below } = lane;
    drawn.push({ job, side, middleX, range, pieces, frontY, depth });
    if (!pieces || middleX === null)
      return offstage(counts[side], direction(side), view, scale);
    if (!range) {
      const half = halfWidth(lane, scale);
      // A small picture has no pay marks, so its crowd may move in from the edge.
      const middle = small
        ? clamp(middleX, clear.x + half, clear.x + clear.width - half)
        : middleX;
      return rowsOfPieces(
        camera,
        pieces,
        middle - half,
        middle + half,
        frontY,
        left,
      );
    }
    const aisle = Math.min(scale * 0.16, 5) + 1;
    const others = counts[side] - pieces;
    return [
      ...rowsOfPieces(
        camera,
        below,
        range.lowX,
        middleX - aisle,
        frontY,
        left,
        true,
      ),
      ...rowsOfPieces(
        camera,
        pieces - below,
        middleX + aisle,
        range.highX,
        frontY,
        right,
      ),
      // A quarter earn less and step out to the left. A quarter earn more and step out to the right.
      ...offstage(Math.floor(others / 2), -1, view, scale),
      ...offstage(Math.ceil(others / 2), 1, view, scale),
    ];
  });

  const payPerPixel = (highest - lowest) / (clear.width - 2 * edge);
  return {
    scale,
    spots,
    labels: {
      topic: "pay",
      lanes: drawn,
      axisY: clear.y + clear.height - axisHeight,
      payAtEdges: [lowest - edge * payPerPixel, highest + edge * payPerPixel],
      xOfPay,
    },
  };
}

/** Both front rows start on the line. Faster growth steps forward. */
function growth(view: View, counts: Counts, jobs: JobPair): Arrangement {
  const { clear, small } = view;
  const phone = view.width < PHONE;
  const alone = jobs.includes(null);
  const trends = jobs.map((job) => job?.trend ?? 0);
  const slowest = Math.min(0, ...trends);
  const fastest = Math.max(0, ...trends);
  const labelHeight = small ? 3 : phone ? 46 : 54;
  const travel = (clear.height * 0.34) / Math.max(fastest - slowest, 0.04);
  const lineY = clear.y + clear.height - labelHeight - fastest * travel;
  const room = lineY + slowest * travel - clear.y;
  const widest = clear.width * (phone ? 0.37 : 0.4);

  let scale = phone ? 26 : 40;
  const columns = (count: number) =>
    Math.max(1, Math.min(count, Math.floor(widest / (scale * COLUMN))));
  const rows = () =>
    Math.max(...counts.map((count) => Math.ceil(count / columns(count))));
  while (scale > 3 && heightOnScreen(rows(), scale) > room) scale -= 0.25;

  const camera = createCamera(view.width, view.height, scale);
  const marks: GrowthMark[] = [];
  const spots = eachSide((side) => {
    const count = counts[side];
    const job = jobs[side];
    const pairPlace = phone ? [0.19, 0.81] : [0.24, 0.76];
    const middleX = clear.x + clear.width * (alone ? 0.5 : pairPlace[side]);
    const across = columns(Math.max(count, 1));
    const width = count ? across * scale * COLUMN : 120;
    const frontY = lineY + trends[side] * travel;
    if (job) marks.push({ side, middleX, width, frontY });
    if (job?.trend == null)
      return offstage(count, direction(side), view, scale);
    return rowsOfPieces(
      camera,
      count,
      middleX - width / 2,
      middleX + width / 2,
      frontY,
      across,
    );
  });
  return {
    scale,
    spots,
    labels: { topic: "growth", marks, lineY },
    lineZ: camera.floorAt(view.width / 2, lineY)[1],
  };
}

/** Each crowd stands on a block. The block is as tall as the score. */
function ai(view: View, counts: Counts, jobs: JobPair): Arrangement {
  const { clear } = view;
  const phone = view.width < PHONE;
  const alone = jobs.includes(null);
  const fullHeight = clear.height * 0.5;
  const room = clear.height - fullHeight - 14;
  const width = clear.width * (phone ? 0.38 : 0.4);

  let scale = phone ? 24 : 38;
  const columns = () => Math.max(1, Math.floor(width / (scale * COLUMN) - 0.8));
  const rows = () =>
    Math.max(1, ...counts.map((count) => Math.ceil(count / columns())));
  const crowdHeight = () => heightOnScreen(rows(), scale) + scale * TILT_SIN;
  while (scale > 3 && crowdHeight() > room) scale -= 0.25;

  const camera = createCamera(view.width, view.height, scale);
  const frontY = clear.y + clear.height - 12;
  const front = camera.floorAt(view.width / 2, frontY)[1];
  const back = front - (rows() * ROW + 1);
  const marks: ScoreMark[] = [];
  const places = eachSide((side) => {
    const sideX = side ? clear.width - width / 2 : width / 2;
    const middleX = clear.x + (alone ? clear.width / 2 : sideX);
    const score = jobs[side]?.ai ?? null;
    const wanted = ((score ?? 0) / 100) * fullHeight;
    // The height in units that fills the wanted number of pixels at the front of the block.
    let height = wanted / (scale * TILT_COS);
    for (let round = 0; round < 4 && wanted; round++)
      height *= wanted / (frontY - camera.project(0, height, front)[1]);
    if (jobs[side])
      marks.push({ side, middleX, width, topY: frontY - wanted, score });
    const block: Block = {
      left: camera.floorAt(middleX - width / 2, frontY)[0],
      right: camera.floorAt(middleX + width / 2, frontY)[0],
      back,
      front,
      height,
    };
    return { block, score };
  });
  const spots = eachSide((side): FloorPoint[] => {
    const count = counts[side];
    const { block, score } = places[side];
    if (score === null) return offstage(count, direction(side), view, scale);
    const across = Math.min(columns(), Math.max(1, count));
    const start = (block.left + block.right) / 2 - (across * COLUMN) / 2;
    const emptyRows = (rows() - Math.ceil(count / across)) / 2;
    return Array.from({ length: count }, (_, i) => [
      start + ((i % across) + 0.5) * COLUMN,
      front - 1 - (Math.floor(i / across) + emptyRows) * ROW,
    ]);
  });
  return {
    scale,
    spots,
    labels: { topic: "ai", marks, frontY, fullHeight },
    blocks: [places[0].block, places[1].block],
  };
}

/** A crowd at the back and one dark piece that walks towards it as `done` goes from 0 to 1. */
function plan(
  view: View,
  counts: Counts,
  _jobs: JobPair,
  done: number,
): Arrangement {
  const { clear } = view;
  const count = counts[0] || counts[1];
  const upper = clear.height * 0.58;
  const stretch = clamp((clear.width * 0.9) / (upper / TILT_SIN), 0.6, 2.6);
  const radius = crowdRadius(Math.max(count, 1));
  const scale = Math.min(
    (clear.width * 0.94) / (2 * radius * Math.sqrt(stretch) + 1.4),
    upper / (2 * (radius / Math.sqrt(stretch)) * TILT_SIN + 2.2),
    view.width < PHONE ? 34 : 50,
  );
  const camera = createCamera(view.width, view.height, scale);
  const [x, z] = camera.floorAt(
    clear.x + clear.width / 2,
    clear.y + upper / 2 + scale * 0.3,
  );
  const crowd = oval(count, 1 / stretch).map((spot): FloorPoint => [
    spot[0] + x,
    spot[1] + z,
  ]);
  const aheadOfYou = crowd.filter((spot) => Math.abs(spot[0] - x) < 1);
  const nearest = Math.max(...aheadOfYou.map((spot) => spot[1]), z - 99);
  const goal = (count ? nearest : z) + 1.25;
  const start = camera.floorAt(
    view.width / 2,
    clear.y + clear.height - 12 - scale * 0.3,
  )[1];
  return {
    scale,
    spots: counts[0] ? [crowd, []] : [[], crowd],
    labels: { topic: "plan" },
    you: [x, start + (goal - start) * done],
  };
}

const arrangements = { people, pay, growth, ai, plan };

export const arrange = (
  topic: Topic,
  view: View,
  counts: Counts,
  jobs: JobPair,
  done = 0,
): Arrangement => arrangements[topic](view, counts, jobs, done);
