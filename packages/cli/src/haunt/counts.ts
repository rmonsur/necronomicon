/** Test-count extraction from `npm test` output (mocha, tap, node:test, jest and vitest). */

export interface TestCounts {
  pass: number | null;
  fail: number | null;
  exitCode: number | null;
  /** First error line of the first failure, when the output has one. */
  firstError: string | undefined;
  /** Set when a red run stopped at the first failure (mocha --bail): the counts are not totals. */
  partial?: string;
}

function num(text: string, re: RegExp): number | undefined {
  const m = re.exec(text);
  return m?.[1] === undefined ? undefined : Number(m[1]);
}

function firstErrorLine(text: string): string | undefined {
  const at = text.search(/\bfailing\b|^# fail\s+[1-9]|^ℹ fail\s+[1-9]|●|FAIL /m);
  const m = /\b(?:[A-Z]\w*Error|AssertionError)\b[^\n]*/.exec(at >= 0 ? text.slice(at) : text);
  return m?.[0].trim();
}

export function parseCounts(output: string, exitCode: number | null): TestCounts {
  let pass: number | undefined;
  let fail: number | undefined;
  pass = num(output, /^\s*(\d+) passing\b/m);
  if (pass !== undefined) fail = num(output, /^\s*(\d+) failing\b/m) ?? 0;
  if (pass === undefined) {
    pass = num(output, /^# pass\s+(\d+)/m) ?? num(output, /^ℹ pass (\d+)/m);
    if (pass !== undefined)
      fail = num(output, /^# fail\s+(\d+)/m) ?? num(output, /^ℹ fail (\d+)/m) ?? 0;
  }
  if (pass === undefined) {
    const jest =
      /^Tests:\s+(?:(\d+) failed, )?(?:\d+ skipped, )?(?:(\d+) passed, )?\d+ total/m.exec(output);
    const vitest = /^\s*Tests\s+(?:(\d+) failed \| )?(\d+) passed/m.exec(output);
    const m = jest ?? vitest;
    if (m) {
      fail = Number(m[1] ?? 0);
      pass = Number(m[2] ?? 0);
    }
  }
  const fails = fail ?? null;
  return {
    pass: pass ?? null,
    fail: fails,
    exitCode,
    firstError: fails !== null && fails > 0 ? firstErrorLine(output) : undefined,
  };
}

/** Green means no failing test and at least one passing one; with no counts, a zero exit code. */
export function isGreen(c: TestCounts): boolean {
  if (c.pass !== null && c.fail !== null) return c.fail === 0 && c.pass > 0;
  return c.exitCode === 0;
}

export function formatCounts(c: TestCounts): string {
  if (c.pass === null || c.fail === null)
    return `exit code ${c.exitCode ?? "none"} (no test counts found)`;
  const counts = `${c.pass} pass, ${c.fail} fail`;
  return c.partial ? `${counts} (${c.partial}, not totals)` : counts;
}
