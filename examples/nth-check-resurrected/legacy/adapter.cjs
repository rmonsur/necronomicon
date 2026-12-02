"use strict";
// Adapter (written for Necronomicon, not part of upstream).
const nthCheck = require("./src/index.js");

function run(input) {
  if (input.kind === "compile") {
    const fn = nthCheck.compile(input.parsed);
    return { matches: input.positions.map((pos) => fn(pos)) };
  }
  const parsed = nthCheck.parse(input.formula);
  const fn = nthCheck(input.formula);
  return { parsed, matches: input.positions.map((pos) => fn(pos)) };
}

module.exports = { run };
