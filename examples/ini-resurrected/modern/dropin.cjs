"use strict";
// Drop-in entry: the rewrite behind ini@1.3.5's public API (parse/decode, stringify/encode, safe, unsafe).
const impl = require("./impl.cjs");

// Read once at load, as ini 1.3.5 does (scar INI-WIN32-EOL).
const eol = typeof process !== "undefined" && process.platform === "win32" ? "\r\n" : "\n";

function encode(obj, opt) {
  // ini 1.3.5 accepts a section name string in place of the options object.
  if (typeof opt === "string") return impl.encode(obj, { section: opt, whitespace: false, eol });
  return impl.encode(obj, { ...(opt || {}), eol });
}

module.exports = {
  parse: impl.decode,
  decode: impl.decode,
  stringify: encode,
  encode,
  safe: impl.safe,
  unsafe: impl.unsafe,
};
