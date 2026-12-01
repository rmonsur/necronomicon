/**
 * Clean-room rewrite of path-to-regexp 0.1.7 (the Express 4 router compiler).
 *
 * Same output as 0.1.7, including regex source, flags and key offsets, for every route outside
 * the superseded region. Intentional divergence (scars CVE-2024-45296, CVE-2024-52798,
 * CVE-2026-4867): when a parameter follows another parameter in the same segment, separated by
 * plain literal text other than ".", and has no custom pattern, its default capture refuses the
 * separator, so the generated regex cannot backtrack catastrophically.
 */

export interface Key {
  name: string | number;
  optional: boolean;
  offset: number;
}

export interface Options {
  strict?: boolean;
  end?: boolean;
  sensitive?: boolean;
}

export type Path = string | RegExp | Path[];

const MATCHING_GROUP = /\((?!\?)/g;
const PARAM = /(\\\/)?(\\\.)?:(\w+)(\(.*?\))?(\*)?(\?)?/g;

interface ParamState {
  /** End offset of the previous parameter in the escaped path, or -1 when the segment restarts. */
  previousEnd: number;
  previousHadStar: boolean;
}

/**
 * Text between the previous parameter and this one, when it is a plain separator inside the
 * same segment. Returns undefined when no backtrack protection applies.
 */
function separatorBefore(
  escaped: string,
  offset: number,
  state: ParamState,
  prefix: { slash: string | undefined; format: string | undefined; capture: string | undefined },
): string | undefined {
  if (state.previousEnd < 0 || state.previousHadStar) return undefined;
  if (prefix.slash || prefix.format || prefix.capture) return undefined;
  const between = escaped.slice(state.previousEnd, offset).replace(/^\?/, "");
  // Only plain literal separators: anything with regex syntax keeps the legacy capture.
  return /^[A-Za-z0-9_\-~@!$&',;=%]+$/.test(between) ? between : undefined;
}

function compileString(path: string, keys: Key[], options: Options, flags: string): RegExp {
  const strict = options.strict;
  const end = options.end !== false;
  const keysOffset = keys.length;
  let extraOffset = 0;
  let name = 0;
  const state: ParamState = { previousEnd: -1, previousHadStar: false };

  let source = `^${path}${strict ? "" : path[path.length - 1] === "/" ? "?" : "/?"}`
    .replace(/\/\(/g, "/(?:")
    .replace(/([/.])/g, "\\$1");

  const escaped = source;
  source = source.replace(
    PARAM,
    (
      match: string,
      slash: string | undefined,
      format: string | undefined,
      key: string,
      capture: string | undefined,
      star: string | undefined,
      optional: string | undefined,
      offset: number,
    ): string => {
      const between = escaped.slice(state.previousEnd, offset);
      if (state.previousEnd >= 0 && between.includes("\\/")) state.previousEnd = -1;
      const separator = separatorBefore(escaped, offset, state, { slash, format, capture });
      const s = slash ?? "";
      const f = format ?? "";
      const o = optional ?? "";
      const group =
        capture ?? (separator !== undefined ? `((?:(?!\\/|${separator}).)+?)` : `([^\\/${f}]+?)`);
      keys.push({ name: key, optional: !!o, offset: offset + extraOffset });
      const result = `${o ? "" : s}(?:${f}${o ? s : ""}${group}${star ? `((?:[\\/${f}].+?)?)` : ""})${o}`;
      extraOffset += result.length - match.length;
      state.previousEnd = offset + match.length;
      state.previousHadStar = !!star;
      return result;
    },
  );

  source = source.replace(/\*/g, (_star: string, index: number): string => {
    let len = keys.length;
    while (len-- > keysOffset) {
      const k = keys[len];
      if (!k || k.offset <= index) break;
      k.offset += 3;
    }
    return "(.*)";
  });

  // Unnamed matching groups get numeric keys, in order, exactly as 0.1.7 does.
  let i = 0;
  let m: RegExpExecArray | null;
  const groups = new RegExp(MATCHING_GROUP.source, "g");
  while ((m = groups.exec(source)) !== null) {
    let escapeCount = 0;
    let index = m.index;
    while (source.charAt(--index) === "\\") escapeCount++;
    if (escapeCount % 2 === 1) continue;
    const existing = keys[keysOffset + i];
    if (keysOffset + i === keys.length || (existing && existing.offset > m.index)) {
      keys.splice(keysOffset + i, 0, { name: name++, optional: false, offset: m.index });
    }
    i++;
  }

  source += end ? "$" : source[source.length - 1] === "/" ? "" : "(?=\\/|$)";
  return new RegExp(source, flags);
}

/**
 * Scar R-PTR-NULL-ARGS (found by W1 in Tribunal round 1): legacy uses `keys || []` and
 * `options || {}`, so callers may pass null for either. Default parameters only cover undefined.
 */
export function pathToRegexp(
  path: Path,
  keysIn?: Key[] | null,
  optionsIn?: Options | null,
): RegExp {
  const keys = keysIn || [];
  const options = optionsIn || {};
  const flags = options.sensitive ? "" : "i";
  if (path instanceof RegExp) {
    let name = 0;
    const groups = new RegExp(MATCHING_GROUP.source, "g");
    let m: RegExpExecArray | null;
    while ((m = groups.exec(path.source)) !== null) {
      keys.push({ name: name++, optional: false, offset: m.index });
    }
    return path;
  }
  if (Array.isArray(path)) {
    const sources = path.map((value) => pathToRegexp(value, keys, options).source);
    return new RegExp(`(?:${sources.join("|")})`, flags);
  }
  return compileString(path, keys, options, flags);
}

/** Pure adapter used by the differential harness: same shape as legacy/adapter.cjs. */
export interface RunInput {
  path: string | string[] | { regexp: string; flags: string };
  options: Options;
  tests: string[];
}

export function run(input: RunInput): unknown {
  const keys: Key[] = [];
  const path =
    typeof input.path === "object" && !Array.isArray(input.path)
      ? new RegExp(input.path.regexp, input.path.flags)
      : input.path;
  const re = pathToRegexp(path, keys, input.options);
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
