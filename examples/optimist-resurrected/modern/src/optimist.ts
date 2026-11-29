/**
 * Clean-room argv parser. Behaviour is specified by
 * .kiro/specs/bugfix-01-cve-2020-7598 and .kiro/necronomicon/map.json.
 * Intentional divergence: key paths containing __proto__, constructor or prototype are dropped.
 */

export interface ParseInput {
  args: string[];
  boolean: string[];
  string: string[];
  alias: Record<string, string | string[]>;
  default: Record<string, unknown>;
}

export type Argv = Record<string, unknown> & { _: unknown[] };

type Bag = Record<string, unknown>;

const FORBIDDEN_SEGMENTS = new Set(["__proto__", "constructor", "prototype"]);

function hasForbiddenSegment(key: string): boolean {
  return key.split(".").some((segment) => FORBIDDEN_SEGMENTS.has(segment));
}

function isContainer(value: unknown): value is Bag {
  return (typeof value === "object" && value !== null) || typeof value === "function";
}

function readProp(target: unknown, key: string): unknown {
  if (target === null || target === undefined) {
    throw new TypeError(`Cannot read properties of ${String(target)} (reading '${key}')`);
  }
  return (target as Bag)[key];
}

/** Failed writes (primitives, read-only members) are silent, matching non-strict legacy semantics. */
function writeProp(target: unknown, key: string, value: unknown): void {
  if (target === null || target === undefined) {
    throw new TypeError(`Cannot set properties of ${String(target)} (setting '${key}')`);
  }
  if (isContainer(target)) Reflect.set(target, key, value);
}

function setKey(obj: Bag, keys: string[], value: unknown): void {
  let o: unknown = obj;
  for (const key of keys.slice(0, -1)) {
    // Walking into an inherited member (e.g. toString) would mutate shared built-ins.
    if (
      o !== null &&
      o !== undefined &&
      !Object.hasOwn(Object(o), key) &&
      readProp(o, key) !== undefined
    )
      return;
    if (readProp(o, key) === undefined) writeProp(o, key, {});
    o = readProp(o, key);
  }
  const last = keys[keys.length - 1] ?? "";
  const existing = readProp(o, last);
  if (existing === undefined || typeof existing === "boolean") writeProp(o, last, value);
  else if (Array.isArray(existing)) existing.push(value);
  else writeProp(o, last, [existing, value]);
}

function toNumberIfNumeric(value: unknown): unknown {
  const num = Number(value);
  return typeof value !== "string" || Number.isNaN(num) ? value : num;
}

function buildAliases(input: Record<string, string | string[]>): Record<string, string[]> {
  const aliases: Record<string, string[]> = {};
  const link = (x: string, y: string): void => {
    if (hasForbiddenSegment(x) || hasForbiddenSegment(y)) return;
    const zs = (aliases[x] ?? []).concat(aliases[y] ?? []).concat(x, y);
    aliases[x] = zs.filter((z) => z !== x);
    aliases[y] = zs.filter((z) => z !== y);
  };
  for (const key of Object.keys(input)) {
    const target = input[key];
    for (const y of Array.isArray(target) ? target : [target ?? ""]) link(key, y);
  }
  return aliases;
}

export function parse(input: ParseInput): Argv {
  const bools: Record<string, boolean> = {};
  const strings: Record<string, boolean> = {};
  for (const name of input.boolean) bools[name] = true;
  for (const name of input.string) strings[name] = true;
  const aliases = buildAliases(input.alias);
  const defaults: Bag = {};
  for (const key of Object.keys(input.default)) {
    if (!hasForbiddenSegment(key)) defaults[key] = input.default[key];
  }
  const args = input.args;
  const argv: Argv = { _: [] };

  const aliasList = (key: string): string[] | undefined => aliases[key];
  const isBoolFlag = (key: string): boolean => {
    if (bools[key]) return true;
    const list = aliasList(key);
    return list ? Boolean(bools[String(list)]) : false;
  };

  const setArg = (key: string, val: unknown): void => {
    if (hasForbiddenSegment(key)) return;
    let value = toNumberIfNumeric(val);
    if (strings[key]) value = val;
    setKey(argv, key.split("."), value);
    for (const x of aliasList(key) ?? []) argv[x] = argv[key];
  };

  for (const key of Object.keys(bools)) setArg(key, defaults[key] || false);

  for (let i = 0; i < args.length; i++) {
    const arg = args[i] ?? "";
    if (arg === "--") {
      argv._.push(...args.slice(i + 1));
      break;
    } else if (/^--.+=/.test(arg)) {
      const m = /^--([^=]+)=([\s\S]*)$/.exec(arg);
      if (!m) throw new TypeError("Cannot read properties of null (reading '1')");
      setArg(m[1] ?? "", m[2]);
    } else if (/^--no-.+/.test(arg)) {
      setArg(arg.slice(5), false);
    } else if (/^--.+/.test(arg)) {
      const key = arg.slice(2);
      const next = args[i + 1];
      if (next !== undefined && !/^-/.test(next) && !isBoolFlag(key)) {
        setArg(key, next);
        i++;
      } else if (next === "true" || next === "false") {
        setArg(key, next === "true");
        i++;
      } else {
        setArg(key, true);
      }
    } else if (/^-[^-]+/.test(arg)) {
      i += parseShortFlags(arg, args[i + 1], setArg, isBoolFlag);
    } else {
      const n = Number(arg);
      argv._.push(strings["_"] || Number.isNaN(n) ? arg : n);
    }
  }

  for (const key of Object.keys(defaults)) {
    if (key in argv) continue;
    argv[key] = defaults[key];
    const target = aliases[key];
    if (target) argv[String(target)] = defaults[key];
  }
  return argv;
}

/** Returns how many extra args were consumed (0 or 1). */
function parseShortFlags(
  arg: string,
  next: string | undefined,
  setArg: (key: string, val: unknown) => void,
  isBoolFlag: (key: string) => boolean,
): number {
  const letters = arg.slice(1, -1).split("");
  for (let j = 0; j < letters.length; j++) {
    const following = letters[j + 1];
    if (following && /\W/.test(following)) {
      setArg(letters[j] ?? "", arg.slice(j + 2));
      return 0;
    }
    setArg(letters[j] ?? "", true);
  }
  const key = arg.slice(-1);
  if (next && !/^-/.test(next) && !isBoolFlag(key)) {
    setArg(key, next);
    return 1;
  }
  if (next && /true|false/.test(next)) {
    setArg(key, next === "true");
    return 1;
  }
  setArg(key, true);
  return 0;
}
