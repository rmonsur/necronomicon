"use strict";
// Adapter (written for Necronomicon, not part of upstream).
// Input shape: { str: unknown, options: unknown }. Inputs must survive structuredClone, so the
// `escape` option is a string tag that this adapter turns into the matching function:
//   "upper"    l => l.toUpperCase()
//   "brackets" l => "[" + l + "]"
//   "html"     l => l with & < > " ' replaced by entities
//   "empty"    () => ""
//   "length"   l => l.length (a number)
//   "nullish"  () => undefined
//   "throw"    () => { throw new RangeError("escape") }
// Any other value (unknown tag, non-string) is passed through unchanged, so the library sees a
// non-function and falls back to the identity escape.
const wrap = require("./src/index.js");

const ESCAPES = new Map([
  ["upper", (l) => l.toUpperCase()],
  ["brackets", (l) => "[" + l + "]"],
  [
    "html",
    (l) =>
      l
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;"),
  ],
  ["empty", () => ""],
  ["length", (l) => l.length],
  ["nullish", () => undefined],
  [
    "throw",
    () => {
      throw new RangeError("escape");
    },
  ],
]);

function run(input) {
  let options = input.options;
  if (
    options !== null &&
    typeof options === "object" &&
    !Array.isArray(options) &&
    Object.prototype.hasOwnProperty.call(options, "escape") &&
    typeof options.escape === "string" &&
    ESCAPES.has(options.escape)
  ) {
    // Spread uses CreateDataProperty, so an own "__proto__" key stays an own key.
    options = { ...options, escape: ESCAPES.get(options.escape) };
  }
  return wrap(input.str, options);
}

module.exports = { run };
