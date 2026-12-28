/** How far the camera looks down, in radians. */
const TILT = 0.66;
export const TILT_SIN = Math.sin(TILT);
export const TILT_COS = Math.cos(TILT);
/** Height of a piece. A piece is one unit wide. */
export const PIECE_HEIGHT = 1.2;

export type FloorPoint = [x: number, z: number];

export type Camera = {
  focal: number;
  distance: number;
  /** Where a point of the scene lands on the screen, in pixels. */
  project(x: number, y: number, z: number): [x: number, y: number];
  /** Which point of the floor lies under a screen pixel. */
  floorAt(screenX: number, screenY: number): FloorPoint;
};

/** A long lens. `scale` is the size of one unit in pixels at the centre of the picture. */
export function createCamera(
  width: number,
  height: number,
  scale: number,
): Camera {
  const focal = 14 * Math.max(width, height, 700);
  const distance = focal / scale;
  return {
    focal,
    distance,
    project(x, y, z) {
      const depth = distance - y * TILT_SIN - z * TILT_COS;
      return [
        width / 2 + (focal * x) / depth,
        height / 2 - (focal * (y * TILT_COS - z * TILT_SIN)) / depth,
      ];
    },
    floorAt(screenX, screenY) {
      const across = (screenX - width / 2) / focal;
      const up = (height / 2 - screenY) / focal;
      const along = (distance * TILT_SIN) / (TILT_SIN - up * TILT_COS);
      return [
        across * along,
        distance * TILT_COS + along * (-TILT_COS - up * TILT_SIN),
      ];
    },
  };
}
