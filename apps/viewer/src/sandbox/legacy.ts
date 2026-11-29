/**
 * Runs the unmodified legacy source inside the worker. This is the documented exception to the
 * no-eval rule (see docs/CODE_HYGIENE.md section 3.4): the viewer exists to execute user-edited
 * code against the legacy oracle, and it runs only inside a throwaway Web Worker.
 */
import type { TargetKey } from "./types";

type Impl = (input: never) => unknown;

const PATH_SHIM = {
  normalize: (p: string): string => p,
  dirname: (p: string): string => p.replace(/\/[^/]*$/, "") || "/",
};

function evaluateCommonJs(source: string, requireShim: (name: string) => unknown): unknown {
  const module: { exports: unknown } = { exports: {} };
  const processShim = {
    argv: ["node", "script"],
    env: {},
    cwd: (): string => "/",
    execPath: "/usr/bin/node",
    exit: (): never => {
      throw new Error("process.exit is not available in the sandbox");
    },
  };
  new Function("module", "exports", "require", "process", source)(
    module,
    module.exports,
    requireShim,
    processShim,
  );
  return module.exports;
}

interface OptimistInstance {
  boolean(names: string[]): unknown;
  string(names: string[]): unknown;
  alias(map: unknown): unknown;
  default(map: unknown): unknown;
  argv: Record<string, unknown>;
}

interface OptimistInput {
  args: string[];
  boolean: string[];
  string: string[];
  alias: unknown;
  default: unknown;
}

function loadOptimist(source: string): Impl {
  const factory = evaluateCommonJs(source, (name) => {
    if (name === "path") return PATH_SHIM;
    if (name === "wordwrap") return () => (text: string) => text;
    throw new Error(`legacy require("${name}") is not available in the sandbox`);
  }) as (args: string[]) => OptimistInstance;

  // Same adapter as examples/optimist-resurrected/legacy/adapter.cjs.
  const parse = (input: OptimistInput): unknown => {
    const instance = factory(input.args.slice());
    if (input.boolean.length > 0) instance.boolean(input.boolean);
    if (input.string.length > 0) instance.string(input.string);
    instance.alias(input.alias);
    instance.default(input.default);
    const argv = instance.argv;
    delete argv["$0"];
    return argv;
  };
  return parse as unknown as Impl;
}

function loadJsonSelect(source: string): Impl {
  const exported = evaluateCommonJs(source, (name) => {
    throw new Error(`legacy require("${name}") is not available in the sandbox`);
  }) as { match: (selector: string, document: unknown) => unknown };
  const match = (input: { selector: string; document: unknown }): unknown =>
    exported.match(input.selector, input.document);
  return match as unknown as Impl;
}

export function loadLegacy(target: TargetKey, source: string): Impl {
  return target === "optimist" ? loadOptimist(source) : loadJsonSelect(source);
}
