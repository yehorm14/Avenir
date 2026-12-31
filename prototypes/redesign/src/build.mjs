// Joins page, style, script, font and figures into one file per preview.
// Run: node prototypes/redesign/src/build.mjs
import { readFileSync, writeFileSync } from "node:fs";

const read = (file, as = "utf8") =>
  readFileSync(new URL(file, import.meta.url), as);
const previews = {
  chart: ["Figtree", "figtree", "300 900"],
  versus: ["Public Sans", "public-sans", "100 900"],
  sentence: ["Instrument Sans", "instrument-sans", "400 700"],
  glass: ["Onest", "onest", "100 900"],
  type: ["Anybody", "anybody", "100 900;font-stretch:50% 150%"],
  solid: ["Schibsted Grotesk", "schibsted-grotesk", "400 900"],
  final: ["Schibsted Grotesk", "schibsted-grotesk", "400 900"],
};
const wanted = process.argv.slice(2);
for (const [name, [family, font, weight]] of Object.entries(previews)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const file = read(`fonts/${font}.woff2`, "base64");
  const parts = {
    style: `/* ${family}, SIL Open Font License 1.1 */
@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url("data:font/woff2;base64,${file}") format("woff2")}
${read(`${name}.css`)}`,
    script: `const DATA = ${read("data.json").trim()};
${read("core.js")}
${read(`${name}.js`)}`,
  };
  const html = read(`${name}.html`).replace(
    /\{\{(style|script)\}\}/g,
    (_, part) => parts[part],
  );
  writeFileSync(new URL(`../${name}.html`, import.meta.url), html);
  console.log(name, Math.round(html.length / 1024) + " KB");
}
