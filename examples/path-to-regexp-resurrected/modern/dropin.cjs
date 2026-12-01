"use strict";
// Drop-in entry: the rewrite behind path-to-regexp@0.1.7's public API (module.exports = fn).
const impl = require("./impl.cjs");

module.exports = impl.pathToRegexp;
