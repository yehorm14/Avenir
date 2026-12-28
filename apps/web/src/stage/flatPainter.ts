import { createCamera, PIECE_HEIGHT, TILT_SIN } from "./camera";
import { INK_COLOUR, visibleBlocks, type Scene } from "./pieces";

const BODY = ["#d44f1c", "#3f80c4", INK_COLOUR];
const TOP = ["#f8804f", "#8cbff2", "#45474d"];

/** Without WebGL the same scene is drawn once, flat, on an ordinary canvas. */
export function paintFlat(canvas: HTMLCanvasElement, scene: Scene) {
  const { width, height, scale } = scene;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.scale(ratio, ratio);
  const camera = createCamera(width, height, scale);

  if (scene.lineZ !== undefined) {
    context.fillStyle = INK_COLOUR;
    context.fillRect(0, camera.project(0, 0, scene.lineZ)[1] - 1.5, width, 3);
  }

  for (const block of visibleBlocks(scene)) {
    const face = (colour: string, corners: [number, number, number][]) => {
      context.fillStyle = colour;
      context.beginPath();
      for (const corner of corners)
        context.lineTo(...camera.project(...corner));
      context.fill();
    };
    const { left, right, back, front, height: top } = block;
    face("#fafaf8", [
      [left, top, back],
      [right, top, back],
      [right, top, front],
      [left, top, front],
    ]);
    face("#d9d9d6", [
      [left, top, front],
      [right, top, front],
      [right, 0, front],
      [left, 0, front],
    ]);
  }

  const radius = scale * 0.47;
  const topRadius = radius * 0.86;
  for (const piece of [...scene.pieces].sort((a, b) => a.z - b.z)) {
    const [x, footY] = camera.project(piece.x, piece.y, piece.z);
    const topY = camera.project(piece.x, piece.y + PIECE_HEIGHT, piece.z)[1];
    context.fillStyle = BODY[piece.colour];
    context.beginPath();
    context.ellipse(x, footY, radius, radius * TILT_SIN, 0, 0, Math.PI);
    context.ellipse(x, topY, topRadius, topRadius * TILT_SIN, 0, Math.PI, 0);
    context.fill();
    context.fillStyle = TOP[piece.colour];
    context.beginPath();
    context.ellipse(x, topY, topRadius, topRadius * TILT_SIN, 0, 0, 7);
    context.fill();
  }
}
