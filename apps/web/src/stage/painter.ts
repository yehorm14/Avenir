import type { Block } from "./arrangements";
import {
  createCamera,
  PIECE_HEIGHT,
  TILT_COS,
  TILT_SIN,
  type Camera,
} from "./camera";
import { FLOOR_COLOUR, visibleBlocks, type Scene } from "./pieces";
import { BLOT, FLOOR, HEADER, SHADOW, SOLID } from "./shaders";
import { blockShape, pieceShape } from "./shapes";

/** Soft daylight from the left, one matt material, real shadows. */

export type PaintOptions = {
  /** Pixels per CSS pixel. The default follows the screen. */
  ratio?: number;
  /** Leave the floor out, for a piece on its own. */
  transparent?: boolean;
};
export type Painter = {
  canvas: HTMLCanvasElement;
  paint(scene: Scene, options?: PaintOptions): void;
};

type Vector = [number, number, number];
type Program = {
  program: WebGLProgram;
  at: (uniform: string) => WebGLUniformLocation | null;
};

const MOST_PIECES = 2000;
const NUMBERS_PER_PIECE = 8;
const CROWDING_SIZE = 512;
const PIECE_COLOURS = ["#f4622a", "#5a9fe6", "#25262a"];
const BLOCK_COLOUR = "#f4f4f2";
const NO_LINE = -1000;

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vector): Vector => {
  const length = Math.hypot(...a);
  return [a[0] / length, a[1] / length, a[2] / length];
};
const TO_SUN = unit([-0.56, 0.7, 0.44]);
const SUN_RIGHT = unit(cross([0, 1, 0], TO_SUN));
const SUN_UP = cross(TO_SUN, SUN_RIGHT);

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** The part of the floor the camera sees, with a margin. */
function floorArea(camera: Camera, width: number, height: number) {
  const corners = [
    camera.floorAt(-40, -60),
    camera.floorAt(width + 40, -60),
    camera.floorAt(-40, height + 90),
    camera.floorAt(width + 40, height + 90),
  ];
  const left = Math.min(...corners.map(([x]) => x));
  const right = Math.max(...corners.map(([x]) => x));
  const back = corners[0][1];
  const rect = [left, back, right - left, corners[2][1] - back];
  return { corners, rect };
}

function cameraMatrix(camera: Camera, width: number, height: number) {
  const across = (2 * camera.focal) / width;
  const up = (2 * camera.focal) / height;
  const near = camera.distance * 0.4;
  const far = camera.distance * 2.2;
  const depth = (far + near) / (far - near);
  const shift = (-2 * far * near) / (far - near);
  // prettier-ignore
  return [
    across, 0, 0, 0,
    0, up * TILT_COS, -TILT_SIN * depth, -TILT_SIN,
    0, -up * TILT_SIN, -TILT_COS * depth, -TILT_COS,
    0, 0, camera.distance * depth + shift, camera.distance,
  ];
}

/** A box around everything visible, seen from the sun. */
function sunMatrix(corners: [number, number][], highest: number) {
  const box = corners.flatMap(([x, z]): Vector[] => [
    [x, 0, z],
    [x, highest, z],
  ]);
  const matrix = new Float32Array(16);
  [SUN_RIGHT, SUN_UP, TO_SUN].forEach((axis, row) => {
    const reach = box.map((point) => dot(axis, point));
    const low = Math.min(...reach);
    const high = Math.max(...reach);
    const sign = row === 2 ? -1 : 1;
    for (let column = 0; column < 3; column++)
      matrix[column * 4 + row] = (sign * 2 * axis[column]) / (high - low);
    matrix[12 + row] = (-sign * (high + low)) / (high - low);
  });
  matrix[15] = 1;
  return matrix;
}

/** Returns null when the browser has no WebGL2. */
export function createPainter(): Painter | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    alpha: true,
    premultipliedAlpha: true,
  });
  if (!gl) return null;
  const onPhone = matchMedia("(max-width: 760px)").matches;
  const shadowSize = onPhone ? 1024 : 2048;

  const createProgram = (source: {
    vertex: string;
    fragment: string;
  }): Program => {
    const program = gl.createProgram();
    for (const [type, text] of [
      [gl.VERTEX_SHADER, source.vertex],
      [gl.FRAGMENT_SHADER, source.fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, HEADER + text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program) ?? "shader failed");
    const locations = new Map<string, WebGLUniformLocation | null>();
    return {
      program,
      at(uniform) {
        if (!locations.has(uniform))
          locations.set(uniform, gl.getUniformLocation(program, uniform));
        return locations.get(uniform) ?? null;
      },
    };
  };

  const pieceNumbers = new Float32Array(MOST_PIECES * NUMBERS_PER_PIECE);
  const pieceBuffer = gl.createBuffer();

  const createMesh = (
    points: number[],
    /** How many numbers each attribute takes. */
    parts: number[],
    { triangles, perPiece }: { triangles?: number[]; perPiece?: boolean } = {},
  ) => {
    const vertexArray = gl.createVertexArray();
    gl.bindVertexArray(vertexArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    const stride = 4 * parts.reduce((sum, size) => sum + size, 0);
    parts.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, i * 12);
    });
    if (perPiece) {
      gl.bindBuffer(gl.ARRAY_BUFFER, pieceBuffer);
      for (const i of [2, 3]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 2) * 16);
        gl.vertexAttribDivisor(i, 1);
      }
    }
    if (triangles) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(
        gl.ELEMENT_ARRAY_BUFFER,
        new Uint16Array(triangles),
        gl.STATIC_DRAW,
      );
    }
    gl.bindVertexArray(null);
    return { vertexArray, corners: triangles?.length ?? 0 };
  };

  const createTexture = (
    inside: number,
    format: number,
    type: number,
    size: number,
    filter: number,
  ) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, inside, size, size, 0, format, type, null);
    for (const [setting, value] of [
      [gl.TEXTURE_MIN_FILTER, filter],
      [gl.TEXTURE_MAG_FILTER, filter],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, setting, value);
    return texture;
  };
  const createTarget = (texture: WebGLTexture, attachment: number) => {
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      attachment,
      gl.TEXTURE_2D,
      texture,
      0,
    );
    return target;
  };

  const createTools = () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, pieceBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, pieceNumbers.byteLength, gl.DYNAMIC_DRAW);
    const piece = pieceShape(onPhone ? 16 : 26);
    const block = blockShape();
    const square = [-1, -1, 1, -1, -1, 1, 1, 1];
    const shadowMap = createTexture(
      gl.DEPTH_COMPONENT24,
      gl.DEPTH_COMPONENT,
      gl.UNSIGNED_INT,
      shadowSize,
      gl.NEAREST,
    );
    const fine = Boolean(
      gl.getExtension("EXT_color_buffer_float") ||
      gl.getExtension("EXT_color_buffer_half_float"),
    );
    const crowdingMap = fine
      ? createTexture(
          gl.RGBA16F,
          gl.RGBA,
          gl.HALF_FLOAT,
          CROWDING_SIZE,
          gl.LINEAR,
        )
      : createTexture(
          gl.RGBA8,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          CROWDING_SIZE,
          gl.LINEAR,
        );
    const compareDepth = gl.createSampler()!;
    gl.samplerParameteri(
      compareDepth,
      gl.TEXTURE_COMPARE_MODE,
      gl.COMPARE_REF_TO_TEXTURE,
    );
    gl.samplerParameteri(compareDepth, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.samplerParameteri(compareDepth, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return {
      solid: createProgram(SOLID),
      floor: createProgram(FLOOR),
      shadow: createProgram(SHADOW),
      blot: createProgram(BLOT),
      pieceMesh: createMesh(piece.points, [3, 3], {
        triangles: piece.triangles,
        perPiece: true,
      }),
      blockMesh: createMesh(block.points, [3, 3], {
        triangles: block.triangles,
      }),
      squareMesh: createMesh(square, [2]),
      blotMesh: createMesh(square, [2], { perPiece: true }),
      shadowMap,
      shadowTarget: createTarget(shadowMap, gl.DEPTH_ATTACHMENT),
      crowdingMap,
      crowdingTarget: createTarget(crowdingMap, gl.COLOR_ATTACHMENT0),
      blotStrength: fine ? 1 : 0.2,
      compareDepth,
    };
  };

  let tools: ReturnType<typeof createTools>;
  try {
    tools = createTools();
  } catch {
    return null;
  }

  const sendPieces = ({ pieces }: Scene) => {
    const count = Math.min(pieces.length, MOST_PIECES);
    for (let i = 0; i < count; i++) {
      const {
        x,
        y,
        z,
        lift,
        leanX = 0,
        leanZ = 0,
        colour,
        tone = 0,
      } = pieces[i];
      pieceNumbers.set(
        [x, y, z, lift, leanX, leanZ, colour, tone],
        i * NUMBERS_PER_PIECE,
      );
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, pieceBuffer);
    gl.bufferSubData(
      gl.ARRAY_BUFFER,
      0,
      pieceNumbers,
      0,
      count * NUMBERS_PER_PIECE,
    );
    return count;
  };

  const paint = (scene: Scene, options: PaintOptions = {}) => {
    const { width, height } = scene;
    const ratio =
      options.ratio ?? Math.min(devicePixelRatio || 1, width < 760 ? 2 : 1.75);
    const pixelsWide = Math.round(width * ratio);
    const pixelsHigh = Math.round(height * ratio);
    if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
      canvas.width = pixelsWide;
      canvas.height = pixelsHigh;
    }
    const count = sendPieces(scene);
    const blocks = visibleBlocks(scene);
    const camera = createCamera(width, height, scene.scale);
    const area = floorArea(camera, width, height);
    const view = cameraMatrix(camera, width, height);
    const highest = Math.max(0, ...blocks.map((block) => block.height));
    const sun = sunMatrix(area.corners, highest + PIECE_HEIGHT + 0.3);
    const rectOf = (block?: Block) =>
      block ? [block.left, block.right, block.back, block.front] : [0, 0, 0, 0];

    const use = ({ program, at }: Program) => {
      gl.useProgram(program);
      gl.uniformMatrix4fv(at("uView"), false, view);
      gl.uniformMatrix4fv(at("uSun"), false, sun);
      gl.uniform4fv(at("uArea"), area.rect);
      gl.uniform3fv(at("uToSun"), TO_SUN);
      gl.uniform1f(at("uTexel"), 1 / shadowSize);
      gl.uniform1i(at("uShadow"), 0);
      gl.uniform1i(at("uDepth"), 1);
      gl.uniform1i(at("uCrowding"), 2);
      gl.uniform3fv(
        at("uColours[0]"),
        [...PIECE_COLOURS, BLOCK_COLOUR].flatMap(rgb),
      );
      gl.uniform4fv(at("uBlocks[0]"), [
        ...rectOf(blocks[0]),
        ...rectOf(blocks[1]),
      ]);
      gl.uniform2f(
        at("uBlockHeights"),
        blocks[0]?.height ?? 0,
        blocks[1]?.height ?? 0,
      );
      return at;
    };
    const drawSolids = (at: Program["at"]) => {
      gl.uniform1i(at("uIsBlock"), 1);
      gl.bindVertexArray(tools.blockMesh.vertexArray);
      for (const block of blocks) {
        gl.uniform4fv(at("uBlockRect"), rectOf(block));
        gl.uniform1f(at("uBlockHeight"), block.height);
        gl.drawElements(
          gl.TRIANGLES,
          tools.blockMesh.corners,
          gl.UNSIGNED_SHORT,
          0,
        );
      }
      gl.uniform1i(at("uIsBlock"), 0);
      gl.bindVertexArray(tools.pieceMesh.vertexArray);
      if (count)
        gl.drawElementsInstanced(
          gl.TRIANGLES,
          tools.pieceMesh.corners,
          gl.UNSIGNED_SHORT,
          0,
          count,
        );
    };
    const bindMaps = (maps: (WebGLTexture | null)[]) =>
      maps.forEach((map, unitNumber) => {
        gl.activeTexture(gl.TEXTURE0 + unitNumber);
        gl.bindTexture(gl.TEXTURE_2D, map);
      });

    // What the sun sees.
    bindMaps([null, null, null]);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, tools.shadowTarget);
    gl.viewport(0, 0, shadowSize, shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 3);
    drawSolids(use(tools.shadow));
    gl.disable(gl.POLYGON_OFFSET_FILL);

    // How crowded each point of the floor is.
    gl.bindFramebuffer(gl.FRAMEBUFFER, tools.crowdingTarget);
    gl.viewport(0, 0, CROWDING_SIZE, CROWDING_SIZE);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(use(tools.blot)("uPart"), tools.blotStrength);
    gl.bindVertexArray(tools.blotMesh.vertexArray);
    if (count) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);

    // The picture.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, pixelsWide, pixelsHigh);
    const [red, green, blue] = rgb(FLOOR_COLOUR);
    if (options.transparent) gl.clearColor(0, 0, 0, 0);
    else gl.clearColor(red, green, blue, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    bindMaps([tools.shadowMap, tools.shadowMap, tools.crowdingMap]);
    gl.bindSampler(0, tools.compareDepth);
    const solid = use(tools.solid);
    gl.uniform3f(
      solid("uEye"),
      0,
      camera.distance * TILT_SIN,
      camera.distance * TILT_COS,
    );
    drawSolids(solid);
    if (!options.transparent) {
      const floor = use(tools.floor);
      gl.uniform3f(floor("uFloor"), red, green, blue);
      gl.uniform1f(floor("uLineZ"), scene.lineZ ?? NO_LINE);
      gl.uniform2f(floor("uSize"), pixelsWide, pixelsHigh);
      gl.bindVertexArray(tools.squareMesh.vertexArray);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.bindVertexArray(null);
    gl.bindSampler(0, null);
  };

  return { canvas, paint };
}
