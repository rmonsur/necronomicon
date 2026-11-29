"use strict";
// Adapter (written for Necronomicon, not part of upstream): exposes the legacy matcher as a
// pure function of one input object.
const JSONSelect = require("./src/jsonselect.js");

function match(input) {
  return JSONSelect.match(input.selector, input.document);
}

module.exports = { match };
