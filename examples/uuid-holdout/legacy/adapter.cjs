"use strict";
// Adapter (written for Necronomicon, not part of upstream): exposes the legacy uuid generator.
const uuid = require("./src/uuid.js");

function generate() {
  return uuid.v4();
}

module.exports = { generate };
