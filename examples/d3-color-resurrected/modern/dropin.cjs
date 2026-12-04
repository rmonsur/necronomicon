"use strict";
// Drop-in entry: the rewrite behind d3-color@1.4.1 public API (same exports as legacy/src/index.js).
const impl = require("./impl.cjs");

Object.defineProperty(exports, "__esModule", { value: true });
exports.color = impl.color;
exports.cubehelix = impl.cubehelix;
exports.gray = impl.gray;
exports.hcl = impl.hcl;
exports.hsl = impl.hsl;
exports.lab = impl.lab;
exports.lch = impl.lch;
exports.rgb = impl.rgb;
