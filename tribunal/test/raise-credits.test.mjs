// creditsFrom reads the figure Kiro CLI reports in stream-json; it never estimates (R11.5).
import assert from "node:assert/strict";
import { test } from "node:test";
import { creditsFrom } from "../../scripts/raise.mjs";

const event = (usage) =>
  JSON.stringify({
    type: "sessionUpdate",
    data: {
      update: { _meta: { kiro: { credits: usage.map((u) => ({ usage: u, unit: "credit" })) } } },
    },
  });

test("the last credit report of the run is its total, rounded to 3 places", () => {
  assert.equal(creditsFrom([event([1.2]), "not json", event([3.3721394932006636])]), 3.372);
});

test("several entries in one report are summed", () => {
  assert.equal(creditsFrom([event([1, 0.5])]), 1.5);
});

test("no report means null, not zero", () => {
  assert.equal(creditsFrom(['{"type":"other"}', "garbage", ""]), null);
  assert.equal(creditsFrom([event([])]), null);
});
