/**
 * Exploit Replay worker (spec 12, R12.8). Runs one published PoC against one package build
 * (legacy or rewrite) and reports wall time and whether a shared prototype was polluted.
 * A fresh worker per run keeps a polluted or hung legacy from affecting the next run.
 * Exception to the no-eval rule: see docs/CODE_HYGIENE.md section 3.4.
 */
export interface ReplayRequest {
  binding: string;
  code: string;
  pollutionCheck: string;
  /** CommonJS entry source; for the rewrite, `index` requires "./impl.cjs". */
  index: string;
  impl?: string;
  /**
   * Other modules the entry may require, keyed by the specifier it uses ("./parse.js",
   * "boolbase"). Legacy packages split across files (nth-check) need this.
   */
  modules?: Record<string, string>;
}

export interface ReplayResponse {
  ms: number;
  polluted: boolean;
  error?: string;
}

const PROCESS_SHIM = { platform: "browser", env: {}, argv: [], cwd: () => "/" };

function runCommonJs(
  source: string,
  module: { exports: unknown },
  require: (name: string) => unknown,
): void {
  new Function("module", "exports", "require", "process", source)(
    module,
    module.exports,
    require,
    PROCESS_SHIM,
  );
}

function load(req: ReplayRequest): unknown {
  const modules = new Map(Object.entries(req.modules ?? {}));
  if (req.impl !== undefined) modules.set("./impl.cjs", req.impl);
  // Node semantics: a module is cached before it runs, so a circular require sees the
  // partial exports instead of recursing forever.
  const cache = new Map<string, { exports: unknown }>();
  const require = (name: string): unknown => {
    if (name === "path") return { normalize: (p: string) => p };
    const key = modules.has(name) ? name : `${name}.js`;
    const cached = cache.get(key);
    if (cached) return cached.exports;
    const source = modules.get(key);
    if (source === undefined)
      throw new Error(`require("${name}") is not available in the replay sandbox`);
    const module: { exports: unknown } = { exports: {} };
    cache.set(key, module);
    runCommonJs(source, module, require);
    return module.exports;
  };
  const entry: { exports: unknown } = { exports: {} };
  runCommonJs(req.index, entry, require);
  return entry.exports;
}

self.onmessage = (event: MessageEvent<ReplayRequest>): void => {
  const req = event.data;
  let response: ReplayResponse;
  try {
    const pkg = load(req);
    const started = performance.now();
    new Function(req.binding, `${req.code};`)(pkg);
    const ms = performance.now() - started;
    const polluted = Boolean(new Function(`return (${req.pollutionCheck});`)());
    response = { ms, polluted };
  } catch (error) {
    response = {
      ms: 0,
      polluted: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
  self.postMessage(response);
};
