import { clamp, type Arrangement, type Block } from "./arrangements";
import type { FloorPoint } from "./camera";
import type { JobPair } from "./job";
import {
  BLUE,
  DARK,
  MOST_PIECES,
  ORANGE,
  toneOf,
  type Colour,
  type DrawnPiece,
} from "./pieces";

/** The pieces on the floor: they slide, lean, bump into each other and come to rest.
 *  Knows nothing about the page. Times are in seconds. */

type Piece = {
  colour: Colour;
  tone: number;
  x: number;
  y: number;
  z: number;
  speedX: number;
  speedY: number;
  speedZ: number;
  leanX: number;
  leanZ: number;
  swayX: number;
  swayZ: number;
  homeX: number;
  homeZ: number;
  /** Seconds before it sets off. */
  wait: number;
  /** Seconds during which a push still outweighs the pull home. */
  pushed: number;
  /** Still falling onto the floor for the first time. */
  arriving: boolean;
  /** On its way off the floor for good. */
  leaving: boolean;
  stride: number;
};

const FALL = 62;
const TOUCHING = 0.98;
const FINGER_REST = 0.42;

const byNumber =
  <T>(numberOf: (item: T) => number) =>
  (a: T, b: T) =>
    numberOf(a) - numberOf(b);

export class Motion {
  pieces: Piece[] = [];
  scale = 0;
  /** Seconds since the last rearrangement. */
  clock = 0;
  private blocks: [Block | null, Block | null] = [null, null];
  private goal: Arrangement | null = null;
  private onFloor: [string | null, string | null] = [null, null];
  private finger = { x: 0, z: 0, fromX: 0, fromZ: 0, left: 0 };

  /** Sends every piece to its spot in the new arrangement. `restart` lets the crowd set off afresh. */
  arrange(
    goal: Arrangement,
    jobs: JobPair,
    view: { width: number; height: number },
    restart: boolean,
  ) {
    this.goal = goal;
    if (!this.scale) this.scale = goal.scale;
    for (const side of [ORANGE, BLUE] as const) {
      const spots = goal.spots[side];
      const id = jobs[side]?.id ?? null;
      const mine = this.pieces.filter(
        (piece) => piece.colour === side && !piece.leaving,
      );
      if (this.onFloor[side] === id && mine.length === spots.length) {
        assignSpots(mine, spots);
        if (restart)
          for (const piece of mine) piece.wait = 0.22 * Math.random();
        continue;
      }
      this.onFloor[side] = id;
      for (const piece of mine) {
        piece.leaving = true;
        piece.wait = Math.random() * 0.15;
        piece.homeX = (side ? 1 : -1) * (view.width / 2 / goal.scale + 4);
        piece.homeZ = piece.z;
      }
      for (const [i, [x, z]] of spots.entries())
        this.pieces.push({
          ...newPiece(side, x, z),
          tone: toneOf(i, side),
          x: x + 0.3 * Math.random(),
          z: z + 0.3 * Math.random(),
          y: view.height / goal.scale + 2 + Math.random() * 9,
          swayX: (Math.random() - 0.5) * 5,
          swayZ: (Math.random() - 0.5) * 5,
          stride: Math.random() * 6,
        });
    }
    const you = this.pieces.find((piece) => piece.colour === DARK);
    if (!goal.you) this.pieces = this.pieces.filter((piece) => piece !== you);
    else if (you) [you.homeX, you.homeZ] = goal.you;
    else this.pieces.push(newPiece(DARK, ...goal.you));
    this.makeRoom();
    if (restart) this.clock = 0;
  }

  /** After many quick changes the pieces that left first go at once, so the new crowd is always drawn. */
  private makeRoom() {
    let tooMany = this.pieces.length - MOST_PIECES;
    if (tooMany > 0)
      this.pieces = this.pieces.filter(
        (piece) => !piece.leaving || tooMany-- <= 0,
      );
  }

  /** Puts everything exactly where it belongs. */
  settle() {
    const { goal } = this;
    if (!goal) return;
    this.pieces = this.pieces.filter((piece) => !piece.leaving);
    this.scale = goal.scale;
    this.blocks = goal.blocks
      ? [{ ...goal.blocks[0] }, { ...goal.blocks[1] }]
      : [null, null];
    for (const piece of this.pieces) {
      piece.x = piece.homeX;
      piece.z = piece.homeZ;
      piece.speedX = piece.speedY = piece.speedZ = 0;
      piece.leanX = piece.leanZ = piece.swayX = piece.swayZ = 0;
      piece.wait = piece.pushed = 0;
      piece.arriving = false;
      piece.y = this.groundUnder(piece);
    }
    this.finger.left = 0;
  }

  /** Moves the finger on the floor. It lifts by itself soon after it stops, so the crowd closes up again. */
  push([x, z]: FloorPoint) {
    const { finger } = this;
    if (finger.left <= 0) [finger.fromX, finger.fromZ] = [x, z];
    [finger.x, finger.z] = [x, z];
    finger.left = FINGER_REST;
  }
  liftFinger() {
    this.finger.left = 0;
  }
  get fingerDown() {
    return this.finger.left > 0;
  }

  /** True when the crowd should have been home long ago. */
  get overdue() {
    return this.clock > 7 && this.finger.left < -2.5;
  }

  drawn(): DrawnPiece[] {
    return this.pieces.map((piece) => ({
      x: piece.x,
      y: piece.y,
      z: piece.z,
      colour: piece.colour,
      tone: piece.tone,
      leanX: piece.leanX,
      leanZ: piece.leanZ,
      lift: piece.y - this.groundUnder(piece),
    }));
  }
  get drawnBlocks(): readonly (Block | null)[] {
    return this.blocks;
  }

  /** Moves everything on by a moment. Returns false once nothing moves any more. */
  step(seconds: number, view: { width: number }): boolean {
    const { goal, finger } = this;
    if (!goal) return false;
    this.clock += seconds;
    this.scale += (goal.scale - this.scale) * (1 - Math.exp(-seconds * 5));
    let busy = Math.abs(goal.scale - this.scale) > goal.scale * 0.002;
    if (this.moveBlocks(goal, seconds)) busy = true;

    const pushing = this.fingerDown;
    const fingerRadius = Math.max(
      1.5,
      (view.width < 600 ? 30 : 44) / this.scale,
    );
    for (const piece of this.pieces) {
      const ground = this.groundUnder(piece);
      if (this.walk(piece, seconds)) busy = true;
      if (
        pushing &&
        piece.y - ground < 1.5 &&
        this.pushAway(piece, fingerRadius)
      )
        busy = true;
      piece.x += piece.speedX * seconds;
      piece.z += piece.speedZ * seconds;
      if (fall(piece, ground, seconds)) busy = true;
      if (sway(piece, seconds)) busy = true;
    }
    [finger.fromX, finger.fromZ] = [finger.x, finger.z];
    const edge = view.width / 2 / this.scale + 2;
    this.bump(pushing, edge);
    finger.left -= seconds;

    if (this.pieces.some((piece) => piece.leaving)) {
      this.pieces = this.pieces.filter(
        (piece) => !piece.leaving || Math.abs(piece.x) < edge,
      );
      busy = true;
    }
    return busy || pushing;
  }

  /** A piece stands on its block when it is over it. */
  private groundUnder({ colour, leaving, x, z }: Piece) {
    const block = colour === DARK ? null : this.blocks[colour];
    const over =
      block &&
      !leaving &&
      x >= block.left &&
      x <= block.right &&
      z >= block.back &&
      z <= block.front;
    return over ? block.height : 0;
  }

  /** Blocks rise once the crowd is over them, and sink before it leaves. */
  private moveBlocks(goal: Arrangement, seconds: number) {
    const crowdIsHome =
      this.clock > 1 &&
      (this.clock > 3 ||
        this.pieces.every(
          (piece) =>
            piece.leaving ||
            (piece.y < 1 &&
              Math.abs(piece.x - piece.homeX) +
                Math.abs(piece.z - piece.homeZ) <
                2),
        ));
    let busy = false;
    for (const side of [ORANGE, BLUE] as const) {
      const wanted = goal.blocks?.[side];
      const block = this.blocks[side];
      if (!wanted) {
        if (!block) continue;
        block.height -= Math.max(block.height * 9, 3) * seconds;
        if (block.height <= 0) this.blocks[side] = null;
        busy = true;
        continue;
      }
      const moved =
        !block ||
        Math.abs(block.left - wanted.left) +
          Math.abs(block.right - wanted.right) +
          Math.abs(block.front - wanted.front) >
          0.01;
      const current = moved ? { ...wanted, height: block?.height ?? 0 } : block;
      this.blocks[side] = current;
      if (!crowdIsHome && current.height <= 0.5) {
        busy = true;
        continue;
      }
      current.height +=
        (wanted.height - current.height) * (1 - Math.exp(-seconds * 4.5));
      if (Math.abs(wanted.height - current.height) > 0.01) busy = true;
      else current.height = wanted.height;
    }
    return busy;
  }

  private walk(piece: Piece, seconds: number) {
    let busy = false;
    if (piece.wait > 0) {
      piece.wait -= seconds;
      busy = true;
    } else if (!piece.arriving || piece.y < 3) {
      const toHomeX = piece.homeX - piece.x;
      const toHomeZ = piece.homeZ - piece.z;
      const far = Math.hypot(toHomeX, toHomeZ);
      const speed = Math.min(far * 5, piece.leaving ? 60 : 36);
      const grip = 1 - Math.exp(-seconds * (piece.pushed > 0 ? 1.4 : 9));
      const pace = far ? speed / far : 0;
      piece.speedX += (toHomeX * pace - piece.speedX) * grip;
      piece.speedZ += (toHomeZ * pace - piece.speedZ) * grip;
      busy = far > 0.03;
    }
    if (piece.pushed > 0) piece.pushed -= seconds;
    return busy;
  }

  private pushAway(piece: Piece, radius: number) {
    const { finger } = this;
    // Nearest point of the finger's path since the last step.
    const pathX = finger.x - finger.fromX;
    const pathZ = finger.z - finger.fromZ;
    const along = clamp(
      ((piece.x - finger.fromX) * pathX + (piece.z - finger.fromZ) * pathZ) /
        (pathX * pathX + pathZ * pathZ || 1),
      0,
      1,
    );
    const awayX = piece.x - finger.fromX - pathX * along;
    const awayZ = piece.z - finger.fromZ - pathZ * along;
    const distance = Math.hypot(awayX, awayZ) || 0.01;
    if (distance >= radius) return false;
    const force = (radius - distance) / distance;
    piece.x += awayX * force * 0.5;
    piece.z += awayZ * force * 0.5;
    piece.speedX += awayX * force * 14;
    piece.speedZ += awayZ * force * 14;
    piece.swayX += awayX * force * 7;
    piece.swayZ += awayZ * force * 7;
    piece.pushed = 0.35;
    return true;
  }

  /** Keeps pieces from standing inside each other. Beyond the edge nobody sees it. */
  private bump(pushing: boolean, edge: number) {
    // Bumping fades so nobody blocks a spot for ever.
    const fading = clamp(1 - (this.clock - 1.2) / 0.8, 0.06, 1);
    const strength =
      pushing || this.pieces.some((piece) => piece.pushed > 0)
        ? Math.max(fading, 0.6)
        : fading;
    const rowOfCells = 4096;
    const cells = new Map<number, Piece[]>();
    for (const piece of this.pieces) {
      if (piece.leaving || piece.y >= 2 + this.groundUnder(piece)) continue;
      if (Math.abs(piece.x) > edge) continue;
      const key = Math.floor(piece.x) * rowOfCells + Math.floor(piece.z);
      const cell = cells.get(key);
      if (cell) cell.push(piece);
      else cells.set(key, [piece]);
    }
    for (const [key, cell] of cells) {
      cell.forEach((piece, i) => {
        for (let k = i + 1; k < cell.length; k++)
          separate(piece, cell[k], strength);
      });
      for (const next of [1, rowOfCells - 1, rowOfCells, rowOfCells + 1])
        for (const other of cells.get(key + next) ?? [])
          for (const piece of cell) separate(piece, other, strength);
    }
  }
}

const newPiece = (colour: Colour, homeX: number, homeZ: number): Piece => ({
  colour,
  tone: 0,
  x: homeX,
  y: 12,
  z: homeZ,
  speedX: 0,
  speedY: 0,
  speedZ: 0,
  leanX: 0,
  leanZ: 0,
  swayX: 0,
  swayZ: 0,
  homeX,
  homeZ,
  wait: 0,
  pushed: 0,
  arriving: true,
  leaving: false,
  stride: 0,
});

/** Gives every piece a spot near it, so the crowd flows instead of crossing itself. */
function assignSpots(pieces: Piece[], spots: FloorPoint[]) {
  const strip = Math.max(1, Math.round(Math.sqrt(spots.length)));
  const fromLeft = [...pieces].sort(byNumber((piece) => piece.x));
  const spotsFromLeft = [...spots].sort(byNumber((spot) => spot[0]));
  for (let i = 0; i < spots.length; i += strip) {
    const some = fromLeft
      .slice(i, i + strip)
      .sort(byNumber((piece) => piece.z));
    spotsFromLeft
      .slice(i, i + strip)
      .sort(byNumber((spot) => spot[1]))
      .forEach((spot, k) => {
        [some[k].homeX, some[k].homeZ] = spot;
      });
  }
}

function fall(piece: Piece, ground: number, seconds: number) {
  if (piece.y <= ground && !piece.speedY) {
    piece.y = ground;
    return false;
  }
  piece.speedY -= FALL * seconds;
  piece.y += piece.speedY * seconds;
  if (piece.y <= ground) {
    piece.y = ground;
    piece.arriving = false;
    if (piece.speedY < -7) {
      piece.speedY *= -0.24;
      piece.swayX += (Math.random() - 0.5) * 7;
      piece.swayZ += (Math.random() - 0.5) * 7;
    } else piece.speedY = 0;
  }
  return true;
}

/** Leaning is a stiff wobble, tipped by speed. Walking pieces rock from side to side. */
function sway(piece: Piece, seconds: number) {
  const speed = Math.hypot(piece.speedX, piece.speedZ);
  piece.stride += speed * seconds * 1.7;
  const rock =
    speed > 0.5
      ? (Math.min(speed * 0.02, 0.13) * Math.sin(piece.stride)) / speed
      : 0;
  const wantedX = piece.speedX * 0.006 - piece.speedZ * rock;
  const wantedZ = piece.speedZ * 0.006 + piece.speedX * rock;
  piece.swayX += ((wantedX - piece.leanX) * 260 - piece.swayX * 9) * seconds;
  piece.swayZ += ((wantedZ - piece.leanZ) * 260 - piece.swayZ * 9) * seconds;
  piece.leanX = clamp(piece.leanX + piece.swayX * seconds, -0.6, 0.6);
  piece.leanZ = clamp(piece.leanZ + piece.swayZ * seconds, -0.6, 0.6);
  return (
    Math.abs(piece.leanX) + Math.abs(piece.leanZ) > 0.006 ||
    Math.abs(piece.swayX) + Math.abs(piece.swayZ) > 0.1
  );
}

function separate(a: Piece, b: Piece, strength: number) {
  const x = b.x - a.x;
  const z = b.z - a.z;
  const squared = x * x + z * z;
  if (squared >= 0.96 || !squared) return;
  const distance = Math.sqrt(squared);
  const push = ((TOUCHING - distance) / distance) * 0.42 * strength;
  a.x -= x * push;
  a.z -= z * push;
  b.x += x * push;
  b.z += z * push;
  a.swayX -= x * push * 3;
  a.swayZ -= z * push * 3;
  b.swayX += x * push * 3;
  b.swayZ += z * push * 3;
}
