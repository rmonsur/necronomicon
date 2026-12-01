"use strict";
// Drop-in entry: the rewrite behind ms@0.7.1 public API, module.exports = function (val, options).
const impl = require("./impl.cjs");

module.exports = function (val, options) {
  return impl.run({ value: val, long: !!(options && options.long) });
};
