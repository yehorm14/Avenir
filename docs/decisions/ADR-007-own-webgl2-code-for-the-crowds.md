# ADR-007: Draw the crowds and the glass with our own small WebGL code

- **Status:** accepted
- **Date:** 2026-12-28
- **Advisor review:** pending

## Context
The approved redesign (issue 78) answers four questions about a job with a crowd of up to about 900 solid pieces that move, throw soft shadows and stand in for 1,000 workers each. A block of glass slides over the choices and bends what lies under it. The app must also work without WebGL, with reduced motion, offline, and on phones, and the plan allows no new runtime library except the font package.

The scene is narrow: one turned shape, up to two blocks, one floor, one light, one fixed camera. Nothing is loaded from files and nothing else in the app is 3D.

## Decision
We draw it with our own code in `apps/web/src/stage`: WebGL2 for the crowd, WebGL for the glass, and no 3D library. The same arrangement is drawn flat on an ordinary canvas when WebGL is missing or lost.

## Options considered
Sizes are minified, then gzipped, bundled with esbuild on 2026-12-28 without React.

| Option | Pros | Cons |
|---|---|---|
| Our own WebGL code | 57 kB, 23 kB gzipped, for everything: figures, wording, motion, both painters, glass, row and components (plus 5 kB of CSS, 2 kB gzipped). Exactly the look that was approved. No dependency to update | We maintain about 130 lines of shader code (100 for the crowd in `shaders.ts`, 30 for the glass in `glass.ts`) and the WebGL calls around it |
| three.js 0.188 | Well known, handles matrices, shadows and loading | 539 kB, 137 kB gzipped, for only the classes this scene needs. The soft contact shadows and the glass would still need our own shaders. The motion, layout, row and fallback code would still be ours |
| Pictures or video | No graphics code | Cannot follow 412 jobs in any pair, and cannot be pushed |
| Flat canvas only | Simplest | Loses the design that was approved |

## How the fallback works
1. `arrangements.ts` works out every spot in screen pixels from the job figures. Both painters and the HTML labels use its result, so they always agree.
2. If the browser gives no WebGL2 context, or a shader does not build, `flatPainter.ts` draws the finished arrangement once on a 2D canvas. Nothing moves and the push button is not offered.
3. If the context is lost while the page is open, the canvas is replaced by a flat one, the small pictures are taken again and the page carries on. It stays flat until the page is reloaded.
4. If the glass has no WebGL, or its shader does not build, or the reader asks for less transparency, more contrast or forced colours, the chosen button gets a plain 3 px border instead, which also shows in Windows high contrast. These wishes are read once, when the first row appears, so a change needs a reload. If the glass loses its context the border takes over, and the glass returns if the browser gives the context back. The choices are real radio buttons either way.
5. With reduced motion, out of sight, or on a machine that stays under about nine frames a second, arrangements appear finished at once.

## Consequences
- One crowd canvas and one glass canvas exist for the whole app and move from page to page, so a page shows at most one `Floor` and one `GlassRow`.
- Nothing is drawn while nothing moves.
- `FLOOR_COLOUR` and `INK_COLOUR` in `pieces.ts` must match `--floor` and `--ink` in the styles, or the picture shows its edge.
- A second, different 3D scene would be a reason to look at a library again.

## Advisor notes
Not reviewed yet.
