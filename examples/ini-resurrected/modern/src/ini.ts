/**
 * Clean-room INI parser and encoder. Intentional divergences:
 * - scar CVE-2020-7788: sections or key paths that would write through __proto__, constructor,
 *   prototype or any inherited member are dropped instead of mutating shared built-ins;
 * - scar INI-WIN32-EOL (found by W1 in Tribunal round 1): legacy writes "\r\n" on Windows. The
 *   rewrite stays pure and takes the line ending as an option; the drop-in entry reads
 *   process.platform once at load, exactly when legacy does.
 */

export type IniInput =
  | { op: "parse"; text: string }
  | { op: "encode"; value: Record<string, unknown>; whitespace: boolean; section?: string };

type Bag = Record<string, unknown>;

const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);

function isContainer(value: unknown): value is Bag {
  return (typeof value === "object" && value !== null) || typeof value === "function";
}

/** True when writing through `key` on `target` would touch a shared built-in. */
function isUnsafeStep(target: unknown, key: string): boolean {
  if (FORBIDDEN.has(key)) return true;
  return isContainer(target) && !Object.hasOwn(target, key) && target[key] !== undefined;
}

/** Writes to primitives are silently ignored, matching the legacy non-strict semantics. */
function setProp(target: unknown, key: string, value: unknown): void {
  if (target === null || target === undefined) {
    throw new TypeError(`Cannot set properties of ${String(target)} (setting '${key}')`);
  }
  if (isContainer(target)) Reflect.set(target, key, value);
}

function isQuoted(val: string): boolean {
  return (
    (val.charAt(0) === '"' && val.slice(-1) === '"') ||
    (val.charAt(0) === "'" && val.slice(-1) === "'")
  );
}

export function safe(val: unknown): string {
  if (
    typeof val !== "string" ||
    /[=\r\n]/.test(val) ||
    /^\[/.test(val) ||
    (val.length > 1 && isQuoted(val)) ||
    val !== val.trim()
  ) {
    return JSON.stringify(val);
  }
  return val.replace(/;/g, "\\;").replace(/#/g, "\\#");
}

function unescapeUnquoted(val: string): string {
  let esc = false;
  let out = "";
  for (let i = 0; i < val.length; i++) {
    const c = val.charAt(i);
    if (esc) {
      out += "\\;#".includes(c) ? c : `\\${c}`;
      esc = false;
    } else if (";#".includes(c)) {
      break;
    } else if (c === "\\") {
      esc = true;
    } else {
      out += c;
    }
  }
  if (esc) out += "\\";
  return out.trim();
}

export function unsafe(input: string | undefined): string {
  let val = (input || "").trim();
  if (isQuoted(val)) {
    if (val.charAt(0) === "'") val = val.substring(1, val.length - 1);
    try {
      val = JSON.parse(val) as string;
    } catch {
      // keep the unparsed text, as the legacy code does
    }
    return val;
  }
  return unescapeUnquoted(val);
}

function dotSplit(str: string): string[] {
  return str
    .replace(/\u0001/g, "\u0002LITERAL\\1LITERAL\u0002")
    .replace(/\\\./g, "\u0001")
    .split(/\./)
    .map((part) =>
      part.replace(/\u0001/g, "\\.").replace(/\u0002LITERAL\\1LITERAL\u0002/g, "\u0001"),
    );
}

export interface EncodeOptions {
  section?: string;
  whitespace?: boolean;
  /** Line ending between entries. Not part of the legacy API; the drop-in sets it. */
  eol?: string;
}

export function encode(obj: Bag, optIn?: EncodeOptions): string {
  const EOL = optIn?.eol ?? "\n";
  const whitespace = optIn?.whitespace === true;
  const section = optIn?.section;
  const separator = whitespace ? " = " : "=";
  const children: string[] = [];
  let out = "";

  for (const k of Object.keys(obj)) {
    const val = obj[k];
    if (val && Array.isArray(val)) {
      for (const item of val) out += `${safe(`${k}[]`)}${separator}${safe(item)}\n`;
    } else if (val && typeof val === "object") {
      children.push(k);
    } else {
      out += `${safe(k)}${separator}${safe(val)}${EOL}`;
    }
  }

  if (section && out.length) out = `[${safe(section)}]${EOL}${out}`;

  for (const k of children) {
    const nk = dotSplit(k).join("\\.");
    const child = encode(obj[k] as Bag, {
      section: (section ? `${section}.` : "") + nk,
      whitespace,
      eol: EOL,
    });
    if (out.length && child.length) out += EOL;
    out += child;
  }
  return out;
}

function openSection(out: Bag, name: string): Bag {
  if (isUnsafeStep(out, name)) return {};
  const existing = out[name];
  const next = existing || {};
  out[name] = next;
  return next as Bag;
}

function storeValue(target: Bag, rawKey: string, value: unknown): void {
  let key = rawKey;
  if (key.length > 2 && key.slice(-2) === "[]") {
    key = key.substring(0, key.length - 2);
    if (FORBIDDEN.has(key)) return;
    if (!target[key]) setProp(target, key, []);
    else if (!Array.isArray(target[key])) setProp(target, key, [target[key]]);
  }
  if (FORBIDDEN.has(key)) return;
  const current = target[key];
  if (Array.isArray(current)) current.push(value);
  else setProp(target, key, value);
}

function nestDottedSections(out: Bag): void {
  const doomed = Object.keys(out).filter((k) => {
    const section = out[k];
    if (!section || typeof section !== "object" || Array.isArray(section)) return false;
    const parts = dotSplit(k);
    let p: Bag = out;
    const last = parts.pop() ?? "";
    const normalized = last.replace(/\\\./g, ".");
    for (const part of parts) {
      // Upstream's CVE-2020-7788 fix (56d2805): a __proto__ part is skipped, not followed.
      if (part === "__proto__") continue;
      if (isUnsafeStep(p, part)) return true;
      if (!p[part] || typeof p[part] !== "object") setProp(p, part, {});
      p = p[part] as Bag;
    }
    if (p === out && normalized === last) return false;
    if (isUnsafeStep(p, normalized)) return true;
    setProp(p, normalized, section);
    return true;
  });
  for (const key of doomed) delete out[key];
}

export function decode(str: string): Bag {
  const out: Bag = {};
  let p: Bag = out;
  const re = /^\[([^\]]*)\]$|^([^=]+)(=(.*))?$/i;

  for (const line of str.split(/[\r\n]+/g)) {
    if (!line || /^\s*[;#]/.test(line)) continue;
    const match = re.exec(line);
    if (!match) continue;
    if (match[1] !== undefined) {
      p = openSection(out, unsafe(match[1]));
      continue;
    }
    const key = unsafe(match[2]);
    let value: unknown = match[3] ? unsafe(match[4]) : true;
    if (value === "true" || value === "false" || value === "null") value = JSON.parse(value);
    storeValue(p, key, value);
  }
  nestDottedSections(out);
  return out;
}

export function run(input: IniInput): unknown {
  if (input.op === "parse") return decode(input.text);
  return encode(input.value, {
    whitespace: input.whitespace === true,
    ...(input.section !== undefined ? { section: input.section } : {}),
  });
}
