import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { build } from "esbuild";

const { outputFiles } = await build({
  stdin: {
    contents: `
      import { createElement } from "react";
      import { renderToStaticMarkup } from "react-dom/server";
      import PayHistory from "./src/PayHistory";
      export const render = (careers) =>
        renderToStaticMarkup(createElement(PayHistory, { careers }));`,
    resolveDir: fileURLToPath(new URL("..", import.meta.url)),
  },
  bundle: true,
  write: false,
  outdir: "out",
  format: "cjs",
  platform: "node",
  jsx: "automatic",
});
const bundled = { exports: {} };
new Function("module", "exports", "require", outputFiles.find((file) => file.path.endsWith(".js")).text)(
  bundled,
  bundled.exports,
  createRequire(import.meta.url),
);
const { render } = bundled.exports;

const point = (year, pay_median_real, flags = []) => ({
  year, pay_median_real, pay_median: pay_median_real, jobs_k: null, flags,
});
const career = (title, history) => ({
  soc: title, title, history,
  evidence_metadata: { price_label: "2024/25 prices", price_base: "CPIH" },
});
const text = (html) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("a year without pay reads as not published, and an estimate says so", () => {
  const said = text(render([
    career("Plumber", [point(2020, 30000, ["bridged_soc2010"]), point(2021, 31000)]),
    career("Baker", [point(2021, null), point(2022, 25000)]),
  ]));
  assert.match(said, /2020 £30,000, estimate Not published/);
  assert.match(said, /2021 £31,000 Not published/);
  assert.match(said, /2022 Not published £25,000/);
  assert.match(said, /ONS , 2020 to 2022, final/);
});

test("cautions appear only when the figures carry them", () => {
  const plain = text(render([career("Plumber", [point(2021, 1), point(2022, 2)])]));
  assert.doesNotMatch(plain, /older|provisional|COVID/);
  const flagged = text(render([
    career("Plumber", [point(2020, 1, ["bridged_low_purity", "covid_year"]), point(2025, 2, ["provisional"])]),
  ]));
  for (const caution of [/mixed several jobs/, /COVID distorted 2020/, /2025 is provisional/])
    assert.match(flagged, caution);
});

test("the provisional years come from the figures", () => {
  const old = text(render([career("Plumber", [point(2018, 1, ["provisional"]), point(2020, 2)])]));
  assert.match(old, /2018 is provisional/);
  assert.doesNotMatch(old, /2025/);
});

test("a job without any pay history is named", () => {
  const both = [career("Plumber", []), career("Baker", [])];
  assert.match(text(render(both)), /No pay history is published for Plumber or Baker\./);
  assert.match(
    text(render([both[0], career("Cook", [point(2024, 1), point(2025, 2)])])),
    /No pay history is published for Plumber\./,
  );
});
