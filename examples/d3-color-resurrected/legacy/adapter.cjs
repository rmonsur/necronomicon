"use strict";
// Adapter (written for Necronomicon, not part of upstream).
// Input contract (shared with the modern run export):
//   { fn, args, from?, ops }
//   fn:   "color" | "rgb" | "hsl" | "lab" | "lch" | "hcl" | "gray" | "cubehelix"
//   args: arguments spread into d3[fn](...args), so arguments.length is preserved.
//   from: optional { fn, args }. When present, `args` is ignored and the value is
//         d3[fn](d3[from.fn](...from.args)), i.e. a one-argument conversion of a Color object.
//   ops:  [{ method, args }]. Each op is applied independently to the constructed value as
//         value[method](...args). A throw propagates out of run().
// Output: { value: Snap, ops: Snap[] }
//   Snap = { t: "null" }
//        | { t: "prim", v }                      for non-object results (string, boolean, ...)
//        | { t: "color", kind, own }             for object results
//   kind: "rgb" | "hsl" | "lab" | "hcl" | "cubehelix" by instanceof d3.<factory>, else "other".
//   own:  [[key, value], ...] for Object.keys(obj) sorted by default code-unit order.
const d3 = require("./src/index.js");

const FACTORIES = ["color", "rgb", "hsl", "lab", "lch", "hcl", "gray", "cubehelix"];

function factory(name) {
  if (!FACTORIES.includes(name)) throw new RangeError("unknown factory");
  return d3[name];
}

function build(spec) {
  return factory(spec.fn)(...spec.args);
}

function kindOf(v) {
  if (v instanceof d3.rgb) return "rgb";
  if (v instanceof d3.hsl) return "hsl";
  if (v instanceof d3.lab) return "lab";
  if (v instanceof d3.hcl) return "hcl";
  if (v instanceof d3.cubehelix) return "cubehelix";
  return "other";
}

function snap(v) {
  if (v === null) return { t: "null" };
  if (typeof v !== "object") return { t: "prim", v };
  return {
    t: "color",
    kind: kindOf(v),
    own: Object.keys(v).sort().map((k) => [k, v[k]]),
  };
}

function run(input) {
  const value = input.from ? factory(input.fn)(build(input.from)) : build(input);
  return {
    value: snap(value),
    ops: input.ops.map((op) => snap(value[op.method](...op.args))),
  };
}

module.exports = { run };
