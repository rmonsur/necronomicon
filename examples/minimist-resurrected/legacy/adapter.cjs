"use strict";
// Adapter (written for Necronomicon, not part of upstream).
const minimist = require("./src/index.js");

function run(input) {
  return minimist(input.args.slice(), input.opts);
}

module.exports = { run };
