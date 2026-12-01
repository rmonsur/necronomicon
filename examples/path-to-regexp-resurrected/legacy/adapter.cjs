"use strict";
// Adapter (written for Necronomicon, not part of upstream): exposes path-to-regexp 0.1.7 as a
// pure function of one input object and returns only observable results.
const pathToRegexp = require("./src/index.js");

function toPath(path) {
  if (path && typeof path === "object" && !Array.isArray(path) && typeof path.regexp === "string") {
    return new RegExp(path.regexp, path.flags || "");
  }
  return path;
}

function run(input) {
  const keys = [];
  const re = pathToRegexp(toPath(input.path), keys, input.options);
  return {
    source: re.source,
    flags: re.flags,
    keys: keys.map((k) => ({ name: k.name, optional: k.optional, offset: k.offset })),
    matches: input.tests.map((t) => {
      const m = re.exec(t);
      return m ? Array.from(m, (x) => (x === undefined ? null : x)) : null;
    }),
  };
}

module.exports = { run };
