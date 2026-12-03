// css-select compares compiled matchers by identity with boolbase's shared functions.
import boolbase from "boolbase";

const { falseFunc, trueFunc } = boolbase;

export type Parsed = [number, number];
export type Matcher = (pos: number) => boolean;

const WHITESPACE = /\s/;

function isDigit(ch: string | undefined): boolean {
  return ch !== undefined && ch >= "0" && ch <= "9";
}

function isSpace(ch: string | undefined): boolean {
  return ch !== undefined && WHITESPACE.test(ch);
}

function isSign(ch: string | undefined): boolean {
  return ch === "+" || ch === "-";
}

/**
 * Hand-written scanner for `^([+-]?\d*n)?\s*(?:([+-]?)\s*(\d+))?$`.
 * The grammar is deterministic, so one forward pass replaces the regex whose
 * adjacent `\s*` runs backtracked quadratically (GHSA-rp65-9cf3-cjxr).
 */
function scanFormula(s: string): Parsed | undefined {
  const n = s.length;
  let i = 0;
  let aText = "";

  let j = 0;
  if (isSign(s[j])) j++;
  while (isDigit(s[j])) j++;
  if (s[j] === "n") {
    aText = s.slice(0, j + 1);
    i = j + 1;
  }

  while (isSpace(s[i])) i++;

  let bText = "";
  if (i < n) {
    let sign = "";
    if (isSign(s[i])) {
      sign = s.charAt(i);
      i++;
    }
    while (isSpace(s[i])) i++;
    const start = i;
    while (isDigit(s[i])) i++;
    if (i === start || i !== n) return undefined;
    bText = sign + s.slice(start, i);
  }

  let a = 0;
  if (aText !== "") {
    a = parseInt(aText, 10);
    if (Number.isNaN(a)) a = aText.charAt(0) === "-" ? -1 : 1;
  }
  return [a, bText !== "" ? parseInt(bText, 10) : 0];
}

export function parse(formula: string): Parsed {
  const normalized = formula.trim().toLowerCase();
  if (normalized === "even") return [2, 0];
  if (normalized === "odd") return [2, 1];
  const parsed = scanFormula(normalized);
  if (parsed === undefined) {
    throw new SyntaxError("n-th rule couldn't be parsed ('" + normalized + "')");
  }
  return parsed;
}

export function compile(parsed: readonly number[]): Matcher {
  let a = parsed[0] as number;
  const b = (parsed[1] as number) - 1;

  if (b < 0 && a <= 0) return falseFunc;

  if (a === -1) return (pos) => pos <= b;
  if (a === 0) return (pos) => pos === b;
  if (a === 1) return b < 0 ? trueFunc : (pos) => pos >= b;

  let bMod = b % a;
  if (bMod < 0) bMod += a;

  if (a > 1) {
    const step = a;
    return (pos) => pos >= b && pos % step === bMod;
  }

  a *= -1;
  const step = a;
  return (pos) => pos <= b && pos % step === bMod;
}

export function nthCheck(formula: string): Matcher {
  return compile(parse(formula));
}

export type RunInput =
  | { kind: "compile"; parsed: Parsed; positions: number[] }
  | { kind?: "formula"; formula: string; positions: number[] };

export type RunOutput = { parsed?: Parsed; matches: boolean[] };

export function run(input: RunInput): RunOutput {
  if (input.kind === "compile") {
    const fn = compile(input.parsed);
    return { matches: input.positions.map((pos) => fn(pos)) };
  }
  const parsed = parse(input.formula);
  const fn = nthCheck(input.formula);
  return { parsed, matches: input.positions.map((pos) => fn(pos)) };
}
