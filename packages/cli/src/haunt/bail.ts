/**
 * Detect a test runner set to stop at the first failure. Express 4.19.2 runs `mocha --bail`, so
 * a red run reports only the tests that ran before the first failure: "585 pass, 1 fail" is not
 * a total. Such counts are marked partial and never shown as totals.
 */
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const PARTIAL_NOTE = "partial: suite stops at first failure";

/** `--bail` or `--bail=n` (mocha, jest, vitest, tap). */
const LONG_BAIL = /(?:^|\s)--bail(?:[=\s]|$)/;
/** `-b` is mocha's, jest's and tap's short form; elsewhere it means something else (`tsc -b`). */
const SHORT_BAIL = /(?:^|\s)-b(?:\s|$)/;
const BAIL_RUNNER = /\b(?:mocha|_mocha|jest|tap)\b/;

/** True when one command in a shell script line passes a bail flag to a test runner. */
export function scriptBails(script: string): boolean {
  return script
    .split(/&&|\|\||[;|\n]/)
    .some((cmd) => LONG_BAIL.test(cmd) || (SHORT_BAIL.test(cmd) && BAIL_RUNNER.test(cmd)));
}
/** `npm run <name>` and `npm run-script <name>` inside a script. */
const NPM_RUN = /\bnpm\s+(?:run|run-script)\s+([\w:.-]+)/g;

function scriptsOf(manifest: unknown): Record<string, string> {
  const out: Record<string, string> = Object.create(null) as Record<string, string>;
  if (typeof manifest !== "object" || manifest === null || !("scripts" in manifest)) return out;
  const s = manifest.scripts;
  if (typeof s === "object" && s !== null)
    for (const [k, v] of Object.entries(s)) if (typeof v === "string") out[k] = v;
  return out;
}

/** The `test` script and every script it reaches through `npm run`, at most a few levels deep. */
export function testScriptText(manifest: unknown): string {
  const scripts = scriptsOf(manifest);
  const seen = new Set<string>();
  const queue = ["test"];
  const parts: string[] = [];
  while (queue.length > 0 && seen.size < 10) {
    const name = queue.shift() ?? "";
    if (seen.has(name) || scripts[name] === undefined) continue;
    seen.add(name);
    const body = scripts[name];
    parts.push(body);
    for (const m of body.matchAll(NPM_RUN)) if (m[1] !== undefined) queue.push(m[1]);
  }
  return parts.join("\n");
}

function configBails(manifest: unknown): boolean {
  if (typeof manifest !== "object" || manifest === null) return false;
  for (const key of ["mocha", "jest"] as const) {
    const cfg = (manifest as Record<string, unknown>)[key];
    if (typeof cfg === "object" && cfg !== null && "bail" in cfg) {
      const b = (cfg as { bail: unknown }).bail;
      if (b === true || (typeof b === "number" && b > 0)) return true;
    }
  }
  return false;
}

const MOCHA_RC = [
  ".mocharc.json",
  ".mocharc.jsonc",
  ".mocharc.yml",
  ".mocharc.yaml",
  ".mocharc.js",
  ".mocharc.cjs",
];
const RC_BAIL = /["']?bail["']?\s*[:=]\s*(?:true|[1-9])/;

/** True when `npm test` in `dir` stops at the first failing test. */
export async function detectBail(dir: string): Promise<boolean> {
  let manifest: unknown;
  try {
    manifest = JSON.parse(await readFile(join(dir, "package.json"), "utf8"));
  } catch {
    return false;
  }
  if (scriptBails(testScriptText(manifest)) || configBails(manifest)) return true;
  for (const rc of MOCHA_RC) {
    const p = join(dir, rc);
    if (existsSync(p) && RC_BAIL.test(await readFile(p, "utf8"))) return true;
  }
  const opts = join(dir, "test/mocha.opts");
  return existsSync(opts) && /(?:^|\s)(?:--bail|-b)(?:\s|$)/.test(await readFile(opts, "utf8"));
}
