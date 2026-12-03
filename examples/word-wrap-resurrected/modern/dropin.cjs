"use strict";
// Drop-in entry: the rewrite behind word-wrap@1.2.3 public API (module.exports = fn).
const impl = require("./impl.cjs");

module.exports = impl.wrap;
