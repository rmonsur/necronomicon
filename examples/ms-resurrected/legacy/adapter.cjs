"use strict";
// Adapter (written for Necronomicon, not part of upstream).
const ms = require("./src/ms.js");

function run(input) {
  return ms(input.value, { long: input.long });
}

module.exports = { run };
