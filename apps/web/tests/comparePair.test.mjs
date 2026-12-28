import assert from "node:assert/strict";
import test from "node:test";
import { loadSource } from "./load-source.mjs";

const { placeJob } = await loadSource("comparePair");
const { normalisePreferences } = await loadSource("preferences");

test("a job goes on the chosen side and the other side stays", () => {
  assert.deepEqual(placeJob(["2134", "2422"], "5241", 0), ["5241", "2422"]);
  assert.deepEqual(placeJob(["2134", "2422"], "5241", 1), ["2134", "5241"]);
});

test("choosing the other side's job swaps the two", () => {
  assert.deepEqual(placeJob(["2134", "2422"], "2422", 0), ["2422", "2134"]);
  assert.deepEqual(placeJob(["2134", "2422"], "2134", 0), ["2134", "2422"]);
});

test("a saved pair survives and a broken one is dropped", () => {
  assert.deepEqual(
    normalisePreferences({ compare: ["5241", "2134"] }).compare,
    ["5241", "2134"],
  );
  for (const broken of [["2134"], ["2134", "2134"], ["2134", 2422], "2134", null])
    assert.equal(normalisePreferences({ compare: broken }).compare, undefined);
});
