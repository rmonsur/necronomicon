"use strict";
// Drop-in entry: the rewrite behind nth-check@1.0.2 public API (function with parse and compile).
const impl = require("./impl.cjs");

module.exports = impl.nthCheck;
module.exports.parse = impl.parse;
module.exports.compile = impl.compile;
