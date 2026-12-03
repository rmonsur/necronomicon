/**
 * Clean-room rewrite of word-wrap@1.2.3 that closes GHSA-j8xg-fqg3-53r7.
 *
 * The advisory region is the trailing-whitespace trim. Legacy ran `/[ \t]*$/gm` over the result,
 * which is quadratic on a long run of spaces or tabs that is not followed by a line terminator.
 * `trimLineEnds` does the same job in one pass. The wrapping regex is unchanged.
 */

export interface WrapOptions {
  width?: number;
  indent?: string;
  newline?: string;
  escape?: (line: string) => string;
  trim?: boolean;
  cut?: boolean;
}

export interface WrapInput {
  str: unknown;
  options: unknown;
}

interface Matchable {
  match(re: RegExp): RegExpMatchArray | null;
}

function identity(line: string): string {
  return line;
}

function isLineTerminator(code: number): boolean {
  return code === 0x0a || code === 0x0d || code === 0x2028 || code === 0x2029;
}

/** Linear equivalent of `text.replace(/[ \t]*$/gm, "")`. */
export function trimLineEnds(text: string): string {
  const pieces: string[] = [];
  const length = text.length;
  let copyFrom = 0;
  let i = 0;
  while (i < length) {
    const code = text.charCodeAt(i);
    if (code !== 0x20 && code !== 0x09) {
      i++;
      continue;
    }
    let end = i;
    for (;;) {
      if (end >= length) break;
      const next = text.charCodeAt(end);
      if (next !== 0x20 && next !== 0x09) break;
      end++;
    }
    if (end >= length || isLineTerminator(text.charCodeAt(end))) {
      pieces.push(text.slice(copyFrom, i));
      copyFrom = end;
    }
    i = end;
  }
  if (copyFrom === 0) return text;
  pieces.push(text.slice(copyFrom));
  return pieces.join("");
}

/** Wraps `str` like word-wrap@1.2.3. Nullish input is returned as is. */
export function wrap(str: unknown, options?: unknown): unknown {
  const opts = (options || {}) as Record<string, unknown>;
  if (str == null) {
    return str;
  }

  const width = opts.width || 50;
  const indent = typeof opts.indent === "string" ? opts.indent : "  ";
  const newline = opts.newline || "\n" + indent;
  const escape = typeof opts.escape === "function" ? (opts.escape as (line: string) => unknown) : identity;

  let regexString = ".{1," + String(width) + "}";
  if (opts.cut !== true) {
    regexString += "([\\s\u200B]+|$)|[^\\s\u200B]+?([\\s\u200B]+|$)";
  }

  const re = new RegExp(regexString, "g");
  // Calling `match` on a non-string subject throws the same TypeError as legacy.
  const lines: string[] = (str as Matchable).match(re) || [];
  const escaped = lines.map((raw) => {
    const line = raw.slice(-1) === "\n" ? raw.slice(0, raw.length - 1) : raw;
    return escape(line) as string;
  });
  const result = indent + escaped.join(newline as string);

  if (opts.trim === true) {
    return trimLineEnds(result);
  }
  return result;
}

const ESCAPES = new Map<string, (line: string) => unknown>([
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

/** Entry point for the conformance harness: `escape` arrives as a string tag. */
export function run(input: WrapInput): unknown {
  let options = input.options;
  if (options !== null && typeof options === "object" && !Array.isArray(options)) {
    const record = options as Record<string, unknown>;
    const tag = Object.prototype.hasOwnProperty.call(record, "escape") ? record.escape : undefined;
    if (typeof tag === "string" && ESCAPES.has(tag)) {
      // Spread uses CreateDataProperty, so an own "__proto__" key stays an own key.
      options = { ...record, escape: ESCAPES.get(tag) };
    }
  }
  return wrap(input.str, options);
}
