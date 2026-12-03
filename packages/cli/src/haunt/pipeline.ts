/** `haunt` orchestration (spec 14 flow). All I/O arrives through `HauntDeps`, so tests inject fakes. */
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { detectImpurity } from "@necro/core";
import type { Fetcher } from "../summon/summon-io.js";
import { isGreen } from "./counts.js";
import type { RunFn } from "./exec.js";
import type { Finding, FindingStatus, Ledger } from "./ledger.js";
import { chainTo, parseLock, type LockGraph } from "./lockfile.js";
import { scanLock, type VulnerablePackage } from "./osv.js";
import { dropinTrial } from "./dropin.js";
import { raiseFor } from "./raise.js";
import { baselineTrial, overridesSnippet, pinManifest, runTrial } from "./trial.js";
import { findJudgedDropin } from "./judged.js";
import { parseTarget, isPackageName, type HauntTarget } from "./url.js";

export interface HauntOptions {
  url: string;
  target: string | undefined;
  raise: boolean;
  yes: boolean;
  dryRun: boolean;
  keepTmp: boolean;
  /** Repository root holding examples/, scripts/ and tribunal/. */
  root: string;
  date: string;
}

export interface HauntDeps {
  run: RunFn;
  makeFetcher: (cacheDir: string) => Fetcher;
  confirm: (question: string) => Promise<boolean>;
  log: (line: string) => void;
  tmpRoot: string;
  nodeVersion: string;
}

export type HauntResult =
  | { kind: "error"; message: string; exitCode: number }
  | { kind: "dry-run"; steps: string[] }
  | { kind: "ledger"; ledger: Ledger };

const SCOPE = "production dependencies in the lockfile";
export const CONFIRM_QUESTION =
  "haunt will clone this repository and run its own install and test scripts (npm ci or install, npm test) on this machine. Continue?";

export function planSteps(t: HauntTarget, o: HauntOptions): string[] {
  return [
    `validate ${t.cloneUrl}${t.ref ? ` at ${t.ref}` : ""} (accepted)`,
    "ask for confirmation, because the target's own install and test scripts will run" +
      (o.yes ? " (skipped, --yes)" : ""),
    `git clone --depth 1${t.ref ? ` --branch ${t.ref}` : ""} into a fresh temporary directory`,
    "baseline: npm ci (npm install when there is no lockfile), then npm test; stop on red",
    `scan the lockfile through the OSV batch API (${SCOPE})${o.target ? `, only ${o.target}` : ""}`,
    "for each advisory with a patched version: override to it, rerun npm test",
    "official fix green: recommend the overrides snippet and stop for that package",
    "official fix red: STUCK; look up a judged drop-in in examples/<cap>/dropin and committed Tribunal data",
    "judged drop-in: npm pack, install through overrides, tree-hash location check, rerun npm test",
    "impure package: REFUSED with the reason",
    o.raise
      ? "no drop-in, pure, --raise: pre-registration check, then scripts/raise.mjs (labelled unjudged)"
      : "no drop-in and no --raise: NO_REWRITE",
    `print the ledger${o.keepTmp ? "; keep the temporary clone (--keep-tmp)" : "; delete the temporary clone"}`,
  ];
}

async function entrySource(dir: string, key: string): Promise<string | undefined> {
  try {
    const pkgDir = join(dir, key);
    const manifest: unknown = JSON.parse(await readFile(join(pkgDir, "package.json"), "utf8"));
    const main =
      typeof manifest === "object" &&
      manifest !== null &&
      "main" in manifest &&
      typeof manifest.main === "string"
        ? manifest.main
        : "index.js";
    const file = join(pkgDir, main.endsWith(".js") || main.endsWith(".cjs") ? main : `${main}.js`);
    return existsSync(file) ? await readFile(file, "utf8") : undefined;
  } catch {
    return undefined;
  }
}

interface Session {
  o: HauntOptions;
  d: HauntDeps;
  dir: string;
  graph: LockGraph;
  baseline: Ledger["baseline"];
  notes: string[];
}

async function handleStuck(
  s: Session,
  v: VulnerablePackage,
  f: Finding,
  source: string | undefined,
): Promise<void> {
  const { name, version } = v.pkg;
  const judged = await findJudgedDropin(s.o.root, name, version, s.d.run);
  if (judged?.tribunal?.verified) {
    f.dropin = {
      cap: judged.cap,
      tests: undefined,
      swapProof: undefined,
      tribunal: judged.tribunal,
    };
    const r = await dropinTrial(s, judged, name);
    f.dropin.tests = r.counts;
    f.dropin.swapProof = r.proof;
    if (r.flake) s.notes.push(`${name}@${version} drop-in trial: ${r.flake}`);
    f.status = r.proof?.ok && isGreen(r.counts) ? "SWAPPED" : "SWAP_RED";
    if (r.error) f.reason = r.error;
    return;
  }
  if (judged) {
    f.dropin = {
      cap: judged.cap,
      tests: undefined,
      swapProof: undefined,
      tribunal: judged.tribunal,
    };
    f.status = "NOT_JUDGED";
    f.reason = judged.tribunal
      ? `a drop-in exists but its latest Tribunal verdict is ${judged.tribunal.verdict}, not VERIFIED; it is not swapped in`
      : "a drop-in exists but no committed Tribunal round has a row for it; it is not swapped in";
    return;
  }
  const impurity = source === undefined ? [] : detectImpurity(source, `${name}.js`);
  if (impurity.length > 0) {
    f.status = "REFUSED";
    f.reason = `refused, not a pure function: ${impurity
      .slice(0, 3)
      .map((i) => `${i.rule} (line ${i.line})`)
      .join("; ")}`;
    return;
  }
  if (s.o.raise) {
    const r = await raiseFor(s.d.run, s.o.root, name);
    f.status = r.ran ? "RAISED_UNJUDGED" : "RAISE_BLOCKED";
    f.reason = r.message;
    return;
  }
  f.status = "NO_REWRITE";
  f.reason =
    "no judged drop-in exists for this package; run with --raise to request one (unjudged until a Tribunal round runs)";
}

async function assess(
  s: Session,
  v: VulnerablePackage,
  source: string | undefined,
): Promise<Finding> {
  const { name, version, key } = v.pkg;
  const f: Finding = {
    name,
    version,
    chain: chainTo(s.graph, key) ?? [s.graph.rootLabel, `${name}@${version}`],
    advisories: v.advisories.map((a) => ({ id: a.id, summary: a.summary })),
    patched: v.patched,
    status: "NO_PATCH",
    official: undefined,
    overridesSnippet: undefined,
    dropin: undefined,
    reason: undefined,
    caveat: undefined,
  };
  if (v.patched === undefined) {
    f.reason = "OSV lists no patched version for this advisory";
    return f;
  }
  const patched = v.patched;
  s.d.log(`trying the official fix ${name}@${patched}`);
  const trial = await runTrial({
    dir: s.dir,
    run: s.d.run,
    dropLock: false,
    mutate: (m) => pinManifest(m, name, patched, false),
  });
  if (trial.flake) s.notes.push(`${name}@${version} official fix ${patched}: ${trial.flake}`);
  f.official = trial.installError
    ? { ...trial.counts, firstError: trial.installError }
    : trial.counts;
  if (isGreen(trial.counts)) {
    f.status = "RECOMMEND_OFFICIAL";
    f.overridesSnippet = overridesSnippet(name, patched);
    return f;
  }
  if (trial.counts.partial)
    f.caveat = `the official fix ${patched} failed only in a run that stops at the first failure, so its counts are partial and the full number of failing tests is unknown`;
  s.d.log(`${name}@${version} is STUCK: the official fix ${patched} breaks tests`);
  await handleStuck(s, v, f, source);
  return f;
}

/** The only end states where the tests stay green with the advisory addressed (R14.7). */
const GREEN_END: ReadonlySet<FindingStatus> = new Set(["RECOMMEND_OFFICIAL", "SWAPPED"]);

/**
 * R14.7: exit 0 only when the tests stay green. Every finding must end on a green official fix
 * or a green swap (SWAPPED requires a passing swap proof and green tests); anything else exits 1.
 */
export function exitCodeFor(findings: readonly Finding[]): number {
  return findings.every((f) => GREEN_END.has(f.status)) ? 0 : 1;
}

async function inClone(
  o: HauntOptions,
  d: HauntDeps,
  target: HauntTarget,
  work: string,
): Promise<HauntResult> {
  const dir = join(work, "clone");
  const base = `${target.owner}/${target.repo}`;
  d.log(`cloning ${base}${target.ref ? ` at ${target.ref}` : ""}`);
  const clone = await d.run(
    "git",
    [
      "-c",
      "advice.detachedHead=false",
      "clone",
      "--depth",
      "1",
      ...(target.ref ? ["--branch", target.ref] : []),
      "--",
      target.cloneUrl,
      dir,
    ],
    { cwd: work, timeoutMs: 10 * 60_000 },
  );
  if (clone.code !== 0)
    return {
      kind: "error",
      message: `git clone failed for ${target.cloneUrl}: ${clone.stderr.trim().split("\n").pop() ?? ""}`,
      exitCode: 1,
    };
  d.log("baseline: install and test");
  const base0 = await baselineTrial(dir, d.run);
  const ledger: Ledger = {
    target: base,
    ref: target.ref,
    date: o.date,
    node: d.nodeVersion,
    baseline: base0.counts,
    scope: SCOPE,
    findings: [],
    credits: 0,
    notes: [],
    exitCode: 0,
  };
  if (base0.flake) ledger.notes.push(`baseline: ${base0.flake}`);
  if (base0.installError || !isGreen(base0.counts)) {
    ledger.notes.push(
      `baseline is red${base0.installError ? ` (install: ${base0.installError})` : ""}; nothing was changed. Fix the baseline first.`,
    );
    ledger.exitCode = 1;
    return { kind: "ledger", ledger };
  }
  // The hidden lockfile always has the v2/v3 `packages` map and reflects what npm installed;
  // a committed package-lock.json may be the old v1 format (css-select 2.1.0).
  const lockFile = [
    join(dir, "node_modules/.package-lock.json"),
    join(dir, "package-lock.json"),
  ].find(existsSync);
  const graph = lockFile
    ? parseLock(await readFile(lockFile, "utf8"), await readFile(join(dir, "package.json"), "utf8"))
    : undefined;
  if (!graph)
    return {
      kind: "error",
      message: "no readable lockfile after install; cannot scan",
      exitCode: 1,
    };
  d.log("scanning the lockfile through OSV");
  const scan = await scanLock(graph, d.makeFetcher(join(work, "osv-cache")));
  if (scan.error) return { kind: "error", message: scan.error, exitCode: 1 };
  const chosen = scan.vulnerable.filter((v) => o.target === undefined || v.pkg.name === o.target);
  if (o.target !== undefined && chosen.length === 0)
    ledger.notes.push(
      `--target ${o.target}: no vulnerable copy of it in the production dependencies`,
    );
  const s: Session = { o, d, dir, graph, baseline: base0.counts, notes: ledger.notes };
  const sources = new Map<string, string | undefined>();
  for (const v of chosen) sources.set(v.pkg.key, await entrySource(dir, v.pkg.key));
  for (const v of chosen) ledger.findings.push(await assess(s, v, sources.get(v.pkg.key)));
  ledger.exitCode = exitCodeFor(ledger.findings);
  const open = ledger.findings.filter((f) => !GREEN_END.has(f.status));
  if (open.length > 0)
    ledger.notes.push(
      `exit 1: ${open.length} dependency(ies) ended without the official fix or a green swap: ${open
        .map((f) => `${f.name}@${f.version} ${f.status}`)
        .join(", ")}`,
    );
  return { kind: "ledger", ledger };
}

export async function haunt(o: HauntOptions, d: HauntDeps): Promise<HauntResult> {
  const parsed = parseTarget(o.url);
  if (!parsed.ok) return { kind: "error", message: parsed.error, exitCode: 1 };
  if (o.target !== undefined && !isPackageName(o.target))
    return {
      kind: "error",
      message: `--target ${JSON.stringify(o.target)} is not an npm package name`,
      exitCode: 1,
    };
  if (o.dryRun) return { kind: "dry-run", steps: planSteps(parsed.value, o) };
  if (!o.yes && !(await d.confirm(CONFIRM_QUESTION)))
    return {
      kind: "error",
      message: "not confirmed; nothing was cloned or run (use --yes to skip the prompt)",
      exitCode: 1,
    };
  const work = await mkdtemp(join(d.tmpRoot, "necro-haunt-"));
  try {
    await mkdir(work, { recursive: true });
    return await inClone(o, d, parsed.value, work);
  } finally {
    if (o.keepTmp) d.log(`kept temporary clone: ${work}`);
    else await rm(work, { recursive: true, force: true });
  }
}
