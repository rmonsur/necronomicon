"use strict";
// Drop-in entry: the rewrite behind ini@1.3.5's public API (parse/decode, stringify/encode, safe, unsafe).
const impl = require("./impl.cjs");

function encode(obj, opt) {
  // ini 1.3.5 accepts a section name string in place of the options object.
  if (typeof opt === "string") return impl.encode(obj, { section: opt, whitespace: false });
  return impl.encode(obj, opt || {});
}

module.exports = {
  parse: impl.decode,
  decode: impl.decode,
  stringify: encode,
  encode,
  safe: impl.safe,
  unsafe: impl.unsafe,
};
