"use strict";
// Adapter (written for Necronomicon, not part of upstream). It exposes the legacy
// argv parser as a pure function: input object in, argv object out.
// `$0` is dropped because it is derived from process.argv/process.cwd() and is not
// part of the parsing capability; necro.config.json records that isolation.
const optimist = require("./src/optimist.js");

function parse(input) {
  let instance = optimist(input.args.slice());
  if (input.boolean.length > 0) instance = instance.boolean(input.boolean);
  if (input.string.length > 0) instance = instance.string(input.string);
  instance = instance.alias(input.alias);
  instance = instance.default(input.default);
  const argv = instance.argv;
  delete argv.$0;
  return argv;
}

module.exports = { parse };
