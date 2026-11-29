"use strict";
// Adapter (written for Necronomicon, not part of upstream): one pure function over parse/encode.
const ini = require("./src/ini.js");

function run(input) {
  if (input.op === "parse") return ini.parse(input.text);
  return ini.encode(input.value, { whitespace: input.whitespace === true, section: input.section });
}

module.exports = { run };
