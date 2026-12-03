/** One install-and-test trial in a copy of the cloned target (R14.3, R14.5). */
import { existsSync } from "node:fs";
import { cp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { formatCounts, isGreen, parseCounts, type TestCounts } from "./counts.js";
import { detectBail, PARTIAL_NOTE } from "./bail.js";
import type { RunFn } from "./exec.js";

export const INSTALL_MS = 15 * 60_000;
export const TEST_MS = 25 * 60_000;
const NPM_ARGS = ["--no-audit", "--no-fund", "--progress=false"];

export type Manifest = Record<string, unknown>;

function dictOf(value: unknown): Record<string, string> {
  const out: Record<string, string> = Object.create(null) as Record<string, string>;
  if (typeof value === "object" && value !== null)
    for (const [k, v] of Object.entries(value)) if (typeof v === "string") out[k] = v;
  return out;
}

/**
 * Pin `name` to `spec`: rewrite the direct dependency when there is one, add it when `addDirect`,
 * and always set `overrides[name]` so nested copies follow. A direct dependency forces the
 * override to `$name`, which npm requires to avoid EOVERRIDE.
 */
export function pinManifest(m: Manifest, name: string, spec: string, addDirect: boolean): Manifest {
  const next: Manifest = { ...m };
  let direct = false;
  for (const field of ["dependencies", "devDependencies", "optionalDependencies"]) {
    const group = dictOf(m[field]);
    if (group[name] !== undefined) {
      group[name] = spec;
      next[field] = { ...group };
      direct = true;
    }
  }
  if (!direct && addDirect) next["dependencies"] = { ...dictOf(m["dependencies"]), [name]: spec };
  next["overrides"] = {
    ...dictOf(m["overrides"]),
    [name]: direct || addDirect ? `$${name}` : spec,
  };
  return next;
}

export function overridesSnippet(name: string, version: string): string {
  return JSON.stringify({ overrides: { [name]: version } }, null, 2);
}

export interface TrialResult {
  counts: TestCounts;
  installError: string | undefined;
  /** Set when the first `npm test` was red and the single rerun was green. Never hidden. */
  flake: string | undefined;
}

/** A red `npm test` is rerun up to this many times in total before it counts as red. */
export const MAX_TEST_ATTEMPTS = 3;

/**
 * `npm test`, rerun after a red. Express 4.19.2's script uses `mocha --bail`, and some of its
 * tests are timing-sensitive (observed on a loaded machine: "should send custom ETag" failed
 * once in six identical runs, stopping the suite at 1046 of 1286). A red that turns green on a
 * rerun is reported as a flake in the ledger; a red that stays red on every attempt is the result.
 */
async function testsOnce(
  run: RunFn,
  dir: string,
): Promise<{ counts: TestCounts; flake: string | undefined }> {
  const reds: TestCounts[] = [];
  const bails = await detectBail(dir);
  for (let i = 0; i < MAX_TEST_ATTEMPTS; i++) {
    const r = await run("npm", ["test"], { cwd: dir, timeoutMs: TEST_MS });
    const parsed = parseCounts(`${r.stdout}\n${r.stderr}`, r.code);
    // A green run under --bail ran every test; only a red one stopped early.
    const counts = bails && !isGreen(parsed) ? { ...parsed, partial: PARTIAL_NOTE } : parsed;
    if (isGreen(counts)) {
      if (reds.length === 0) return { counts, flake: undefined };
      const earlier = reds
        .map((c) => `${formatCounts(c)}${c.firstError ? `; ${c.firstError}` : ""}`)
        .join(" | ");
      return {
        counts,
        flake: `${reds.length} earlier npm test run(s) were red (${earlier}); run ${reds.length + 1} was green (${formatCounts(counts)})`,
      };
    }
    reds.push(counts);
  }
  return { counts: reds[0] ?? NO_COUNTS, flake: undefined };
}

const NO_COUNTS: TestCounts = { pass: null, fail: null, exitCode: null, firstError: undefined };

export interface TrialInput {
  dir: string;
  run: RunFn;
  mutate: (m: Manifest) => Manifest;
  /** Drop the lockfile first, as W3 does for a local-tarball swap. */
  dropLock: boolean;
  /** Called after install and before tests, with the trial's own directory. */
  afterInstall?: (trialDir: string) => Promise<void>;
}

function installFailure(stderr: string): string {
  const line = stderr
    .split("\n")
    .find((l) => l.includes("npm error") && !l.includes("A complete log"));
  return (line ?? stderr.trim().split("\n").pop() ?? "npm install failed").trim();
}

/**
 * Each trial runs in a fresh copy of the baseline tree. Reusing one node_modules lets an earlier
 * trial's upgraded packages stay installed (npm keeps a copy that still satisfies its range),
 * which contaminates the next result.
 */
export async function runTrial(t: TrialInput): Promise<TrialResult> {
  const trialDir = `${t.dir}-trial`;
  await rm(trialDir, { recursive: true, force: true });
  await cp(t.dir, trialDir, { recursive: true, verbatimSymlinks: true });
  try {
    const manifestPath = join(trialDir, "package.json");
    const current = JSON.parse(await readFile(manifestPath, "utf8")) as Manifest;
    await writeFile(manifestPath, `${JSON.stringify(t.mutate(current), null, 2)}\n`);
    if (t.dropLock) await rm(join(trialDir, "package-lock.json"), { force: true });
    const install = await t.run("npm", ["install", ...NPM_ARGS], {
      cwd: trialDir,
      timeoutMs: INSTALL_MS,
    });
    if (install.code !== 0)
      return {
        counts: { pass: null, fail: null, exitCode: install.code, firstError: undefined },
        installError: installFailure(install.stderr),
        flake: undefined,
      };
    await t.afterInstall?.(trialDir);
    return { ...(await testsOnce(t.run, trialDir)), installError: undefined };
  } finally {
    await rm(trialDir, { recursive: true, force: true });
  }
}

export async function baselineTrial(dir: string, run: RunFn): Promise<TrialResult> {
  const hasLock = existsSync(join(dir, "package-lock.json"));
  const install = await run("npm", [hasLock ? "ci" : "install", ...NPM_ARGS], {
    cwd: dir,
    timeoutMs: INSTALL_MS,
  });
  if (install.code !== 0)
    return {
      counts: { pass: null, fail: null, exitCode: install.code, firstError: undefined },
      installError: installFailure(install.stderr),
      flake: undefined,
    };
  return { ...(await testsOnce(run, dir)), installError: undefined };
}
