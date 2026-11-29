/**
 * Clean-room JSONSelect level-2 matcher. Behaviour is specified by
 * .kiro/specs/ and .kiro/necronomicon/map.json. Intentional divergence (scar HASOWN-KEY):
 * documents that own a key named "hasOwnProperty" no longer crash the traversal.
 */

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

type Expr = undefined | null | boolean | number | string | Expr[];
type Token = [number, string | number, unknown?];

interface Simple {
  type?: string;
  id?: string;
  pc?: string;
  pf?: string;
  a?: number;
  b?: number;
  has?: Selector[];
  expr?: Expr;
}

type Part = Simple | string;
type Seq = Part[];
type Selector = Seq;

const ERRORS: Record<string, string> = {
  bop: "binary operator expected",
  ee: "expression expected",
  epex: "closing paren expected ')'",
  ijs: "invalid json string",
  mcp: "missing closing paren",
  mepf: "malformed expression in pseudo-function",
  mexp: "multiple expressions not allowed",
  mpc: "multiple pseudo classes (:xxx) not allowed",
  nmi: "multiple ids not allowed",
  pex: "opening paren expected '('",
  se: "selector expected",
  sex: "string expected",
  sra: "string required after '.'",
  uc: "unrecognized char",
  ucp: "unexpected closing paren",
  ujs: "unclosed json string",
  upc: "unrecognized pseudo class",
};

function fail(code: string, context?: string | number): never {
  throw new Error(`${ERRORS[code]}${context && ` in '${context}'`}`);
}

function jsonParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    return fail("ijs", error instanceof Error ? error.message : String(error));
  }
}

const TOKEN = { psc: 1, psf: 2, typ: 3, str: 4, ide: 5 } as const;

const LEX = new RegExp(
  "^(?:" +
    "([\\r\\n\\t\\ ]+)|" +
    "([~*,>\\)\\(])|" +
    "(string|boolean|null|array|object|number)|" +
    "(:(?:root|first-child|last-child|only-child))|" +
    "(:(?:nth-child|nth-last-child|has|expr|val|contains))|" +
    "(:\\w+)|" +
    '(?:(\\.)?(\\"(?:[^\\\\\\"]|\\\\[^\\"])*\\"))|' +
    '(\\")|' +
    "\\.((?:[_a-zA-Z]|[^\\0-\\0177]|\\\\[^\\r\\n\\f0-9a-fA-F])(?:[_a-zA-Z0-9\\-]|[^\\u0000-\\u0177]|(?:\\\\[^\\r\\n\\f0-9a-fA-F]))*)" +
    ")",
);

const NTH = /^\s*\(\s*(?:([+-]?)([0-9]*)n\s*(?:([+-])\s*([0-9]))?|(odd|even)|([+-]?[0-9]+))\s*\)/;

function lex(text: string, start = 0): Token | undefined {
  const m = LEX.exec(text.slice(start));
  if (!m) return undefined;
  const off = start + m[0].length;
  if (m[1]) return [off, " "];
  if (m[2]) return [off, m[0]];
  if (m[3]) return [off, TOKEN.typ, m[0]];
  if (m[4]) return [off, TOKEN.psc, m[0]];
  if (m[5]) return [off, TOKEN.psf, m[0]];
  if (m[6]) return fail("upc", text);
  if (m[8]) return [off, m[7] ? TOKEN.ide : TOKEN.str, jsonParse(m[8])];
  if (m[9]) return fail("ujs", text);
  if (m[10]) return [off, TOKEN.ide, m[10].replace(/\\([^\r\n\f0-9a-fA-F])/g, "$1")];
  return undefined;
}

// ---- expressions -------------------------------------------------------------------------

const EXPR = new RegExp(
  "^\\s*(?:" +
    "(true|false|null)|" +
    "(-?\\d+(?:\\.\\d*)?(?:[eE][+\\-]?\\d+)?)|" +
    '("(?:[^\\]|\\[^"])*")|' +
    "(x)|" +
    "(&&|\\|\\||[\\$\\^<>!\\*]=|[=+\\-*/%<>])|" +
    "([\\(\\)])" +
    ")",
);

const isType = (value: unknown, type: string): boolean => typeof value === type;
const num = (v: unknown): number => v as number;
const str = (v: unknown): string => v as string;
const bothNumbers = (l: unknown, r: unknown): boolean => isType(l, "number") && isType(r, "number");
const bothStrings = (l: unknown, r: unknown): boolean => isType(l, "string") && isType(r, "string");

const OPERATORS: Record<string, [number, (l: unknown, r: unknown) => unknown]> = {
  "*": [9, (l, r) => num(l) * num(r)],
  "/": [9, (l, r) => num(l) / num(r)],
  "%": [9, (l, r) => num(l) % num(r)],
  "+": [7, (l, r) => num(l) + num(r)],
  "-": [7, (l, r) => num(l) - num(r)],
  "<=": [5, (l, r) => bothNumbers(l, r) && num(l) <= num(r)],
  ">=": [5, (l, r) => bothNumbers(l, r) && num(l) >= num(r)],
  "$=": [
    5,
    (l, r) => bothStrings(l, r) && str(l).lastIndexOf(str(r)) === str(l).length - str(r).length,
  ],
  "^=": [5, (l, r) => bothStrings(l, r) && str(l).indexOf(str(r)) === 0],
  "*=": [5, (l, r) => bothStrings(l, r) && str(l).indexOf(str(r)) !== -1],
  ">": [5, (l, r) => bothNumbers(l, r) && num(l) > num(r)],
  "<": [5, (l, r) => bothNumbers(l, r) && num(l) < num(r)],
  "=": [3, (l, r) => l === r],
  "!=": [3, (l, r) => l !== r],
  "&&": [2, (l, r) => l && r],
  "||": [1, (l, r) => l || r],
};

type ExprToken = [number, unknown, unknown?];

function exprLex(text: string, start: number): ExprToken | undefined {
  const m = EXPR.exec(text.slice(start));
  if (!m) return undefined;
  const off = start + m[0].length;
  const v = m[1] || m[2] || m[3] || m[5] || m[6];
  if (m[1] || m[2] || m[3]) return [off, 0, jsonParse(v as string)];
  if (m[4]) return [off, 0, undefined];
  return [off, v];
}

function precedence(op: unknown): number {
  const entry = OPERATORS[op as string];
  if (!entry) throw new TypeError("Cannot read properties of undefined (reading '0')");
  return entry[0];
}

function exprParse2(text: string, start: number): [number, Expr] {
  const l = exprLex(text, start);
  let lhs: Expr;
  let off = start;
  if (l && l[1] === "(") {
    const inner = exprParse2(text, l[0]);
    const p = exprLex(text, inner[0]);
    if (!p || p[1] !== ")") fail("epex", text);
    off = (p as ExprToken)[0];
    lhs = ["(", inner[1]];
  } else if (!l || (l[1] && l[1] !== "x")) {
    return fail("ee", `${text} - ${(l as ExprToken)[1] && (l as ExprToken)[1]}`);
  } else {
    lhs = l[1] === "x" ? undefined : (l[2] as Expr);
    off = l[0];
  }

  const op = exprLex(text, off);
  if (!op || op[1] === ")") return [off, lhs];
  if (op[1] === "x" || !op[1]) fail("bop", `${text} - ${op[1] && op[1]}`);

  const right = exprParse2(text, op[0]);
  off = right[0];
  let rhs = right[1] as Expr[];

  let v: Expr;
  if (typeof rhs !== "object" || rhs[0] === "(" || precedence(op[1]) < precedence(rhs[1])) {
    v = [lhs, op[1] as string, rhs as Expr];
  } else {
    v = rhs;
    while (
      typeof rhs[0] === "object" &&
      (rhs[0] as Expr[])[0] !== "(" &&
      precedence(op[1]) >= precedence((rhs[0] as Expr[])[1])
    ) {
      rhs = rhs[0] as Expr[];
    }
    rhs[0] = [lhs, op[1] as string, rhs[0]];
  }
  return [off, v];
}

function deparen(v: Expr): Expr {
  if (typeof v !== "object" || v === null) return v;
  if (v[0] === "(") return deparen(v[1]);
  return [deparen(v[0]), v[1], deparen(v[2])];
}

function exprParse(text: string, start: number): [number, Expr] {
  const e = exprParse2(text, start);
  return [e[0], deparen(e[1])];
}

function exprEval(expr: Expr, x: unknown): unknown {
  if (expr === undefined) return x;
  if (expr === null || typeof expr !== "object") return expr;
  const lhs = exprEval(expr[0], x);
  const rhs = exprEval(expr[2], x);
  return (OPERATORS[expr[1] as string] as [number, (l: unknown, r: unknown) => unknown])[1](
    lhs,
    rhs,
  );
}

// ---- parser -------------------------------------------------------------------------------

interface Hints {
  usesSiblingOp?: boolean;
}

function parse(text: string, start: number, nested: boolean): [number, Selector] {
  // Nested parses (inside :has) receive no hints object, exactly like the legacy parser.
  const hints = (nested ? undefined : {}) as Hints;
  let a: Seq = [];
  let alternatives: Seq[] | undefined;
  let readParen = false;
  let off = start;

  for (;;) {
    const s = parseSelector(text, off);
    a.push(s[1]);
    let t = lex(text, (off = s[0]));
    if (t && t[1] === " ") t = lex(text, (off = t[0]));
    if (!t) break;
    if (t[1] === ">" || t[1] === "~") {
      if (t[1] === "~") hints.usesSiblingOp = true;
      a.push(t[1]);
      off = t[0];
    } else if (t[1] === ",") {
      if (alternatives === undefined) alternatives = [a];
      else alternatives.push(a);
      a = [];
      off = t[0];
    } else if (t[1] === ")") {
      if (!nested) fail("ucp", t[1]);
      readParen = true;
      off = t[0];
      break;
    }
  }
  if (nested && !readParen) fail("mcp", text);
  if (alternatives) alternatives.push(a);
  const combined: Selector = alternatives ? [",", ...(alternatives as unknown as Part[])] : a;
  const result = !nested && hints.usesSiblingOp ? normalize(combined) : combined;
  return [off, result];
}

function isSimple(part: Part | undefined): part is Simple {
  return typeof part === "object";
}

function normalizeOne(sel: Selector): Selector {
  const sels: Selector[] = [];
  let i = 0;
  for (; i < sel.length; i++) {
    if (sel[i] !== "~") continue;
    if (i < 2 || sel[i - 2] !== ">") {
      let s: Selector = sel.slice(0, i - 1);
      s = s.concat([{ has: [[{ pc: ":root" }, ">", sel[i - 1] as Part]] }, ">"]);
      s = s.concat(sel.slice(i + 1));
      sels.push(s);
    }
    if (i > 1) {
      const at = sel[i - 2] === ">" ? i - 3 : i - 2;
      let s: Selector = sel.slice(0, at);
      const z: Simple = {};
      const base = sel[at];
      if (isSimple(base)) Object.assign(z, base);
      if (!z.has) z.has = [];
      z.has.push([{ pc: ":root" }, ">", sel[i - 1] as Part]);
      s = s.concat(z, ">", sel.slice(i + 1));
      sels.push(s);
    }
    break;
  }
  if (i === sel.length) return sel;
  return sels.length > 1
    ? ([","] as Selector).concat(sels as unknown as Part[])
    : (sels[0] as Selector);
}

function normalize(sels: Selector): Selector {
  if (sels[0] === ",") {
    // Legacy iterates with `var i = i` (undefined), so the loop body never runs.
    return [","];
  }
  return normalizeOne(sels);
}

function expectParen(l: Token | undefined, text: string): Token {
  if (!l || l[1] !== "(") fail("pex", text);
  return l as Token;
}

function skipSpace(text: string, l: Token | undefined, off: number): [Token | undefined, number] {
  if (l && l[1] === " ") {
    const next = lex(text, l[0]);
    return [next, l[0]];
  }
  return [l, off];
}

function parseValPseudo(text: string, l0: Token, s: Simple): Token | undefined {
  s.expr = [undefined, l0[2] === ":val" ? "=" : "*=", undefined];
  let off = l0[0];
  let l = lex(text, off);
  [l, off] = skipSpace(text, l, off);
  l = expectParen(l, text);
  l = lex(text, (off = l[0]));
  [l, off] = skipSpace(text, l, off);
  if (!l || l[1] !== TOKEN.str) fail("sex", text);
  (s.expr as Expr[])[2] = (l as Token)[2] as Expr;
  l = lex(text, (off = (l as Token)[0]));
  [l, off] = skipSpace(text, l, off);
  if (!l || l[1] !== ")") fail("epex", text);
  return l;
}

function parseNth(text: string, l: Token, s: Simple): void {
  if (s.pc || s.pf) fail("mpc", text);
  s.pf = l[2] as string;
  const m = NTH.exec(text.slice(l[0]));
  if (!m) fail("mepf", text);
  const g = m as RegExpExecArray;
  if (g[5]) {
    s.a = 2;
    s.b = g[5] === "odd" ? 1 : 0;
  } else if (g[6]) {
    s.a = 0;
    s.b = parseInt(g[6], 10);
  } else {
    s.a = parseInt((g[1] ? g[1] : "+") + (g[2] ? g[2] : "1"), 10);
    s.b = g[3] ? parseInt(g[3] + g[4], 10) : 0;
  }
  l[0] += g[0].length;
}

function parsePseudoFunction(text: string, l: Token, s: Simple): Token | undefined {
  const name = l[2];
  if (name === ":val" || name === ":contains") return parseValPseudo(text, l, s);
  if (name === ":has") {
    let off = l[0];
    let t = lex(text, off);
    [t, off] = skipSpace(text, t, off);
    const paren = expectParen(t, text);
    const h = parse(text, paren[0], true);
    paren[0] = h[0];
    if (!s.has) s.has = [];
    s.has.push(h[1]);
    return paren;
  }
  if (name === ":expr") {
    if (s.expr) fail("mexp", text);
    const e = exprParse(text, l[0]);
    l[0] = e[0];
    s.expr = e[1];
    return l;
  }
  parseNth(text, l, s);
  return l;
}

function parseSelector(text: string, start: number): [number, Simple] {
  let off = start;
  let soff = start;
  const s: Simple = {};
  let l = lex(text, off);
  if (l && l[1] === " ") {
    soff = off = l[0];
    l = lex(text, off);
  }
  if (l && l[1] === TOKEN.typ) {
    s.type = l[2] as string;
    l = lex(text, (off = l[0]));
  } else if (l && l[1] === "*") {
    l = lex(text, (off = l[0]));
  }

  while (l !== undefined) {
    if (l[1] === TOKEN.ide) {
      if (s.id) fail("nmi", l[1]);
      s.id = l[2] as string;
    } else if (l[1] === TOKEN.psc) {
      if (s.pc || s.pf) fail("mpc", l[1]);
      if (l[2] === ":first-child") {
        s.pf = ":nth-child";
        s.a = 0;
        s.b = 1;
      } else if (l[2] === ":last-child") {
        s.pf = ":nth-last-child";
        s.a = 0;
        s.b = 1;
      } else {
        s.pc = l[2] as string;
      }
    } else if (l[1] === TOKEN.psf) {
      const after = parsePseudoFunction(text, l, s);
      if (after) l = after;
    } else {
      break;
    }
    l = lex(text, (off = l[0]));
  }

  if (soff === off) fail("se", text);
  return [off, s];
}

// ---- evaluator ----------------------------------------------------------------------------

function typeOf(value: unknown): string {
  if (value === null) return "null";
  const t = typeof value;
  return t === "object" && Array.isArray(value) ? "array" : t;
}

const BAIL = { bail: true };

function matchNode(
  node: unknown,
  sel: Selector,
  id: string | undefined,
  numIn: number | undefined,
  tot: number | undefined,
): [boolean, Selector[]] {
  const sels: Selector[] = [];
  const first = sel[0];
  const cs = (first === ">" ? sel[1] : first) as Simple;
  let m = true;
  let n = numIn as number;
  if (cs.type) m = m && cs.type === typeOf(node);
  if (cs.id) m = m && cs.id === id;
  if (m && cs.pf) {
    if (cs.pf === ":nth-last-child") n = (tot as number) - n;
    else n++;
    if (cs.a === 0) {
      m = cs.b === n;
    } else {
      const mod = (n - (cs.b as number)) % (cs.a as number);
      m = !mod && n * (cs.a as number) + (cs.b as number) >= 0;
    }
  }
  if (m && cs.has) {
    const bail = (): never => {
      throw BAIL;
    };
    for (const inner of cs.has) {
      try {
        forEachMatch(inner, node, bail);
      } catch (e) {
        // Legacy swallows every other error here and treats it as "no match".
        if (e === BAIL) continue;
      }
      m = false;
      break;
    }
  }
  if (m && cs.expr) m = exprEval(cs.expr, node) as boolean;
  if (first !== ">" && (first as Simple).pc !== ":root") sels.push(sel);

  if (m) {
    if (first === ">") {
      if (sel.length > 2) {
        m = false;
        sels.push(sel.slice(2));
      }
    } else if (sel.length > 1) {
      m = false;
      sels.push(sel.slice(1));
    }
  }
  return [m, sels];
}

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function forEachMatch(
  sel: Selector,
  obj: unknown,
  fun: ((value: unknown) => void) | undefined,
  id?: string,
  num?: number,
  tot?: number,
): void {
  const alternatives: Selector[] = sel[0] === "," ? (sel.slice(1) as unknown as Selector[]) : [sel];
  const next: Selector[] = [];
  let call = false;
  for (const alternative of alternatives) {
    const x = matchNode(obj, alternative, id, num, tot);
    if (x[0]) call = true;
    next.push(...x[1]);
  }
  if (next.length && typeof obj === "object") {
    const union = [",", ...next] as unknown as Selector;
    if (Array.isArray(obj)) {
      for (let i = 0; i < obj.length; i++)
        forEachMatch(union, obj[i], fun, undefined, i, obj.length);
    } else if (obj !== null) {
      for (const k in obj) {
        if (hasOwn(obj, k)) forEachMatch(union, (obj as Record<string, unknown>)[k], fun, k);
      }
    }
  }
  if (call && fun) fun(obj);
}

export interface MatchInput {
  selector: string;
  document: Json;
}

export function match(input: MatchInput): Json[] {
  const { selector, document: obj } = input;
  const sel = parse(selector, 0, false)[1];
  const found: Json[] = [];
  forEachMatch(sel, obj, (x) => found.push(x as Json));
  return found;
}
