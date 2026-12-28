export type Pair = [orange: string, blue: string];
export const examplePair: Pair = ["2134", "2422"];

/** Putting a job on one side. Choosing the other side's job swaps the two. */
export const placeJob = (pair: Pair, id: string, side: 0 | 1): Pair => {
  if (pair[1 - side] === id) return [pair[1], pair[0]];
  return side === 0 ? [id, pair[1]] : [pair[0], id];
};
