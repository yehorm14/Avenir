import type { Block } from "./arrangements";

export const ORANGE = 0;
export const BLUE = 1;
export const DARK = 2;
export type Colour = typeof ORANGE | typeof BLUE | typeof DARK;

/** The page's own floor and ink. The scene is painted in them, so it has no edge.
 *  They match `--floor` and `--ink` in the styles. */
export const FLOOR_COLOUR = "#ececea";
export const INK_COLOUR = "#17181b";

/** One piece as the painters need it. */
export type DrawnPiece = {
  x: number;
  y: number;
  z: number;
  colour: Colour;
  /** Height above what it stands on. A lifted piece throws a fainter shadow. */
  lift: number;
  leanX?: number;
  leanZ?: number;
  /** A little lighter or darker than its colour. */
  tone?: number;
};

/** The painter has room for this many at once. */
export const MOST_PIECES = 2000;

export type Scene = {
  width: number;
  height: number;
  /** Size of one unit in pixels. */
  scale: number;
  pieces: readonly DrawnPiece[];
  blocks?: readonly (Block | null)[];
  lineZ?: number;
};

export const toneOf = (index: number, side: number) =>
  0.05 * Math.sin((index + side * 500) * 12.9898);

/** A block this low is not worth drawing. */
export const visibleBlocks = (scene: Scene): Block[] =>
  (scene.blocks ?? []).filter(
    (block): block is Block => block !== null && block.height >= 0.02,
  );
