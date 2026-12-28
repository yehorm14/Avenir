import { PIECE_HEIGHT } from "./camera";

export type Shape = {
  /** Position and normal, six numbers for each point. */
  points: number[];
  triangles: number[];
};

/** The piece: one turned outline, a soft-edged foot that narrows into a round top. */
export function pieceShape(slices: number): Shape {
  const outline: [radius: number, y: number][] = [[0.41, 0]];
  for (let i = 0; i <= 3; i++) {
    const angle = (i / 3) * 1.75;
    outline.push([
      0.41 + 0.06 * Math.sin(angle),
      0.06 - 0.06 * Math.cos(angle),
    ]);
  }
  outline.push([0.452, 0.2], [0.424, 0.4], [0.392, 0.6], [0.368, 0.74]);
  for (let i = 0; i <= 7; i++) {
    const angle = 0.12 + (i / 7) * (Math.PI / 2 - 0.12);
    outline.push([
      0.364 * Math.cos(angle),
      PIECE_HEIGHT - 0.364 + 0.364 * Math.sin(angle),
    ]);
  }

  const points: number[] = [];
  const triangles: number[] = [];
  const last = outline.length - 1;
  outline.forEach(([radius, y], ring) => {
    const below = outline[Math.max(ring - 1, 0)];
    const above = outline[Math.min(ring + 1, last)];
    const [outward, upward] =
      ring === last ? [0, 1] : [above[1] - below[1], below[0] - above[0]];
    const length = Math.hypot(outward, upward) || 1;
    for (let slice = 0; slice <= slices; slice++) {
      const angle = (slice / slices) * 2 * Math.PI;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      points.push(radius * cos, y, radius * sin);
      points.push(
        (outward / length) * cos,
        upward / length,
        (outward / length) * sin,
      );
      if (ring && slice) joinToPrevious(triangles, ring, slice, slices + 1);
    }
  });
  return { points, triangles };
}

/** The block: a ball cut in eight and pulled apart, which gives a box with rounded edges.
 *  The second three numbers say which corner a point belongs to. */
export function blockShape(): Shape {
  const heights: [degrees: number, corner: number][] = [
    [90, 1],
    [60, 1],
    [30, 1],
    [0, 1],
    [0, -1],
    [-30, -1],
    [-90, -1],
  ];
  const around: [degrees: number, quarter: number][] = [];
  for (let quarter = 0; quarter < 4; quarter++)
    for (const degrees of [0, 30, 60, 90])
      around.push([quarter * 90 + degrees, quarter]);
  around.push(around[0]);

  const points: number[] = [];
  const triangles: number[] = [];
  const radians = Math.PI / 180;
  heights.forEach(([up, cornerY], ring) =>
    around.forEach(([turn, quarter], i) => {
      points.push(
        Math.cos(up * radians) * Math.cos(turn * radians),
        Math.sin(up * radians),
        Math.cos(up * radians) * Math.sin(turn * radians),
      );
      points.push(
        quarter === 0 || quarter === 3 ? 1 : -1,
        cornerY,
        quarter < 2 ? 1 : -1,
      );
      if (ring && i) joinToPrevious(triangles, ring, i, around.length);
    }),
  );
  triangles.push(0, 4, 8, 0, 8, 12);
  return { points, triangles };
}

/** Two triangles between this point, the one before it and the ring below. */
function joinToPrevious(
  triangles: number[],
  ring: number,
  place: number,
  ringSize: number,
) {
  const here = ring * ringSize + place;
  const below = here - ringSize;
  triangles.push(below - 1, here - 1, below, below, here - 1, here);
}
