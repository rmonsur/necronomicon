"use strict";
// Drop-in entry: the rewrite behind minimist@1.2.5 public API (module.exports = fn).
const impl = require("./impl.cjs");

module.exports = impl.minimist;
