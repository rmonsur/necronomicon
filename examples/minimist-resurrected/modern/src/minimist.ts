/**
 * Clean-room rewrite of minimist 1.2.5.
 *
 * Same output as 1.2.5 for every argv outside the superseded region. Intentional divergence
 * (scar CVE-2021-44906): a key path segment named "constructor" that resolves to a function is
 * refused, like "__proto__" already was, so `--_.constructor.constructor.prototype.x` cannot
 * reach Object.prototype.
 */

type Bag = Record<string, unknown>;

export interface Options {
  string?: string | string[];
  boolean?: boolean | string | string[];
  alias?: Record<string, string | string[]>;
  default?: Record<string, unknown>;
  stopEarly?: boolean;
  "--"?: boolean;
  unknown?: (arg: string) => boolean;
}

export interface ParsedArgs {
  [key: string]: unknown;
  _: unknown[];
}

/** `[].concat(x)`: arrays are spread, anything else becomes a single element. */
function concat(x: unknown): unknown[] {
  return Array.isArray(x) ? [...(x as unknown[])] : [x];
}

function isNumber(x: unknown): boolean {
  if (typeof x === "number") return true;
  if (/^0x[0-9a-f]+$/i.test(String(x))) return true;
  return /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(e[-+]?\d+)?$/.test(String(x));
}

function hasKey(obj: Bag, keys: string[]): boolean {
  let o: Bag = obj;
  for (const key of keys.slice(0, -1)) o = (o[key] || {}) as Bag;
  const key = keys[keys.length - 1] ?? "";
  return key in o;
}

/** CVE-2021-44906 guard, the same rule upstream adopted in 1.2.6. */
function isConstructorOrProto(obj: Bag, key: string): boolean {
  return (key === "constructor" && typeof obj[key] === "function") || key === "__proto__";
}

/**
 * Property write with sloppy-mode semantics: legacy minimist is not strict, so a write to a
 * primitive (for example a boolean flag later used as a dotted path) is silently ignored.
 */
function put(target: unknown, key: string, value: unknown): void {
  if (target === null || target === undefined) {
    throw new TypeError(`Cannot set properties of ${String(target)} (setting '${key}')`);
  }
  if (typeof target === "object" || typeof target === "function") Reflect.set(target, key, value);
}

function isBuiltinPrototype(x: unknown): boolean {
  return x === Object.prototype || x === Number.prototype || x === String.prototype;
}

interface Flags {
  bools: Record<string, boolean>;
  strings: Record<string, boolean>;
  unknownFn: ((arg: string) => boolean) | null;
  allBools?: boolean;
}

function makeSetKey(flags: Flags) {
  return function setKey(obj: Bag, keys: string[], value: unknown): void {
    let o: Bag = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i] ?? "";
      if (isConstructorOrProto(o, key)) return;
      if (o[key] === undefined) put(o, key, {});
      if (isBuiltinPrototype(o[key])) put(o, key, {});
      if (o[key] === Array.prototype) put(o, key, []);
      o = o[key] as Bag;
    }
    const key = keys[keys.length - 1] ?? "";
    if (isConstructorOrProto(o, key)) return;
    if (isBuiltinPrototype(o)) o = {};
    if (o === (Array.prototype as unknown)) o = [] as unknown as Bag;
    const existing = o[key];
    if (existing === undefined || flags.bools[key] || typeof existing === "boolean") {
      put(o, key, value);
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      put(o, key, [existing, value]);
    }
  };
}

function buildAliases(opts: Options): Record<string, string[]> {
  const aliases: Record<string, string[]> = {};
  const source = opts.alias || {};
  for (const key of Object.keys(source)) {
    aliases[key] = concat(source[key]) as string[];
    for (const x of aliases[key] ?? []) {
      aliases[x] = [key].concat((aliases[key] ?? []).filter((y) => x !== y));
    }
  }
  return aliases;
}

export function minimist(argsIn: string[], optsIn?: Options): ParsedArgs {
  const opts: Options = optsIn || {};
  const flags: Flags = { bools: {}, strings: {}, unknownFn: null };
  if (typeof opts.unknown === "function") flags.unknownFn = opts.unknown;
  if (typeof opts.boolean === "boolean" && opts.boolean) {
    flags.allBools = true;
  } else {
    for (const key of concat(opts.boolean).filter(Boolean)) flags.bools[String(key)] = true;
  }
  const aliases = buildAliases(opts);
  for (const key of concat(opts.string).filter(Boolean)) {
    const k = String(key);
    flags.strings[k] = true;
    // Legacy indexes by the alias array itself, i.e. its comma-joined string.
    if (aliases[k]) flags.strings[String(aliases[k])] = true;
  }
  const defaults: Bag = (opts.default || {}) as Bag;
  const argv: ParsedArgs = { _: [] };
  const setKey = makeSetKey(flags);

  const argDefined = (key: string, arg: string): unknown =>
    (flags.allBools && /^--[^=]+$/.test(arg)) ||
    flags.strings[key] ||
    flags.bools[key] ||
    aliases[key];

  const setArg = (key: string, val: unknown, arg?: string): void => {
    if (arg && flags.unknownFn && !argDefined(key, arg)) {
      if (flags.unknownFn(arg) === false) return;
    }
    const value = !flags.strings[key] && isNumber(val) ? Number(val) : val;
    setKey(argv, key.split("."), value);
    for (const x of aliases[key] || []) setKey(argv, x.split("."), value);
  };

  const aliasIsBoolean = (key: string): boolean => (aliases[key] ?? []).some((x) => flags.bools[x]);

  for (const key of Object.keys(flags.bools)) {
    setArg(key, defaults[key] === undefined ? false : defaults[key]);
  }

  let args = argsIn;
  let notFlags: string[] = [];
  if (args.indexOf("--") !== -1) {
    notFlags = args.slice(args.indexOf("--") + 1);
    args = args.slice(0, args.indexOf("--"));
  }

  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    if (/^--.+=/.test(arg)) {
      const m = /^--([^=]+)=([\s\S]*)$/.exec(arg) as RegExpExecArray;
      const key = m[1] as string;
      let value: unknown = m[2];
      if (flags.bools[key]) value = value !== "false";
      setArg(key, value, arg);
    } else if (/^--no-.+/.test(arg)) {
      const key = (/^--no-(.+)/.exec(arg) as RegExpExecArray)[1] as string;
      setArg(key, false, arg);
    } else if (/^--.+/.test(arg)) {
      const key = (/^--(.+)/.exec(arg) as RegExpExecArray)[1] as string;
      const next = args[i + 1];
      if (
        next !== undefined &&
        !/^-/.test(next) &&
        !flags.bools[key] &&
        !flags.allBools &&
        (aliases[key] ? !aliasIsBoolean(key) : true)
      ) {
        setArg(key, next, arg);
        i++;
      } else if (/^(true|false)$/.test(String(next))) {
        setArg(key, next === "true", arg);
        i++;
      } else {
        setArg(key, flags.strings[key] ? "" : true, arg);
      }
    } else if (/^-[^-]+/.test(arg)) {
      i += shortFlags(arg, args[i + 1], { flags, aliases, setArg, aliasIsBoolean });
    } else {
      if (!flags.unknownFn || flags.unknownFn(arg) !== false) {
        argv._.push(flags.strings["_"] || !isNumber(arg) ? arg : Number(arg));
      }
      if (opts.stopEarly) {
        argv._.push(...args.slice(i + 1));
        break;
      }
    }
  }

  for (const key of Object.keys(defaults)) {
    if (!hasKey(argv, key.split("."))) {
      setKey(argv, key.split("."), defaults[key]);
      for (const x of aliases[key] || []) setKey(argv, x.split("."), defaults[key]);
    }
  }

  if (opts["--"]) {
    argv["--"] = [...notFlags];
  } else {
    // One push per element, as legacy does: `_` may have been overwritten by a boolean flag.
    for (const key of notFlags) argv._.push(key);
  }
  return argv;
}

interface ShortContext {
  flags: Flags;
  aliases: Record<string, string[]>;
  setArg: (key: string, val: unknown, arg?: string) => void;
  aliasIsBoolean: (key: string) => boolean;
}

/** `-abc` clusters. Returns 1 when the following argument was consumed as a value. */
function shortFlags(arg: string, following: string | undefined, ctx: ShortContext): number {
  const { flags, aliases, setArg, aliasIsBoolean } = ctx;
  const letters = arg.slice(1, -1).split("");
  let broken = false;
  for (let j = 0; j < letters.length; j++) {
    const letter = letters[j] as string;
    const next = arg.slice(j + 2);
    if (next === "-") {
      setArg(letter, next, arg);
      continue;
    }
    if (/[A-Za-z]/.test(letter) && /=/.test(next)) {
      setArg(letter, next.split("=")[1], arg);
      broken = true;
      break;
    }
    if (/[A-Za-z]/.test(letter) && /-?\d+(\.\d*)?(e-?\d+)?$/.test(next)) {
      setArg(letter, next, arg);
      broken = true;
      break;
    }
    const after = letters[j + 1];
    if (after && /\W/.test(after)) {
      setArg(letter, arg.slice(j + 2), arg);
      broken = true;
      break;
    }
    setArg(letter, flags.strings[letter] ? "" : true, arg);
  }
  const key = arg.slice(-1)[0] as string;
  if (broken || key === "-") return 0;
  if (
    following &&
    !/^(-|--)[^-]/.test(following) &&
    !flags.bools[key] &&
    (aliases[key] ? !aliasIsBoolean(key) : true)
  ) {
    setArg(key, following, arg);
    return 1;
  }
  if (following && /^(true|false)$/.test(following)) {
    setArg(key, following === "true", arg);
    return 1;
  }
  setArg(key, flags.strings[key] ? "" : true, arg);
  return 0;
}

/** Pure adapter for the W0 differential harness: same shape as legacy/adapter.cjs. */
export function run(input: { args: string[]; opts: Options }): unknown {
  return minimist(input.args, input.opts);
}
