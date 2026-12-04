/**
 * FIXTURE tests: the target repository, the advisory feed and the test output below are
 * hand-written toys (see test/fixtures/README.md). They exercise the pipeline offline and are
 * never a result. Real results are in docs/haunt-runs/.
 */
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { RunFn, RunResult } from "../src/haunt/exec.js";
import { PARTIAL_NOTE } from "../src/haunt/bail.js";
import { formatLedger, REPLACED_LINE } from "../src/haunt/ledger.js";
import { haunt, type HauntDeps, type HauntOptions } from "../src/haunt/pipeline.js";
import type { Fetcher } from "../src/summon/summon-io.js";

const FIXTURE = resolve(dirname(fileURLToPath(import.meta.url)), "fixtures/haunt-fixture");
const URL_OK = "https://github.com/fixture/app/tree/v1.0.0";
const done = (code: number, stdout = ""): RunResult => ({
  code,
  stdout,
  stderr: "",
  timedOut: false,
});

type Scenario =
  | "flaky-official"
  | "official-green"
  | "official-red"
  | "official-red-bail"
  | "baseline-red"
  | "test-throws";

function fakeFetcher(seen: string[]): Fetcher {
  return {
    async json<T>(url: string, init?: { method?: string; body?: string }) {
      seen.push(url);
      if (url.endsWith("/v1/querybatch")) {
        seen.push(`body ${init?.body ?? ""}`);
        const q = (
          JSON.parse(init?.body ?? "{}") as {
            queries: { package: { name: string }; version: string }[];
          }
        ).queries;
        const results = q.map((x) =>
          x.package.name === "fixture-vuln-dep" ? { vulns: [{ id: "FIXTURE-1" }] } : {},
        );
        return { ok: true, status: 200, body: { results } as T };
      }
      const vuln = {
        id: "FIXTURE-1",
        summary: "fixture advisory (fake feed)",
        affected: [
          {
            package: { name: "fixture-vuln-dep", ecosystem: "npm" },
            ranges: [{ type: "SEMVER", events: [{ introduced: "0" }, { fixed: "1.0.5" }] }],
          },
        ],
      };
      return { ok: true, status: 200, body: vuln as T };
    },
    async text() {
      return { ok: false, status: 0, body: undefined, error: "unused" };
    },
  };
}

function fakeRun(scenario: Scenario, calls: string[]): RunFn {
  let flakyRuns = 0;
  return async (cmd, args, opts) => {
    calls.push(`${cmd} ${args.join(" ")}`);
    if (cmd === "git") {
      const dest = args[args.length - 1] ?? "";
      await cp(FIXTURE, dest, { recursive: true });
      if (scenario === "official-red-bail") {
        const m = JSON.parse(await readFile(join(dest, "package.json"), "utf8")) as Record<
          string,
          unknown
        >;
        m["scripts"] = { test: "mocha --reporter spec --bail test/" };
        await writeFile(join(dest, "package.json"), JSON.stringify(m));
      }
      return done(0);
    }
    if (cmd === "npm" && args[0] === "test") {
      if (scenario === "test-throws") throw new Error("boom while testing");
      const m = JSON.parse(await readFile(join(opts.cwd, "package.json"), "utf8")) as {
        overrides?: Record<string, string>;
      };
      if (scenario === "baseline-red" && !m.overrides) return done(1, "  1 passing\n  2 failing\n");
      if (!m.overrides) return done(0, "  10 passing (1s)\n");
      if (scenario === "flaky-official" && flakyRuns++ === 0)
        return done(1, "  3 passing\n  1 failing\n");
      return scenario === "official-green" || scenario === "flaky-official"
        ? done(0, "  10 passing (1s)\n")
        : done(
            1,
            "  7 passing (1s)\n  3 failing\n\n  1) x:\n     TypeError: fixture is not a function\n",
          );
    }
    return done(0);
  };
}

let tmpRoot: string;
let repoRoot: string;
beforeEach(async () => {
  tmpRoot = await mkdtemp(join(tmpdir(), "haunt-test-tmp-"));
  repoRoot = await mkdtemp(join(tmpdir(), "haunt-test-root-"));
});
afterEach(async () => {
  await rm(tmpRoot, { recursive: true, force: true });
  await rm(repoRoot, { recursive: true, force: true });
});

function setup(scenario: Scenario, over: Partial<HauntOptions> = {}) {
  const calls: string[] = [];
  const fetched: string[] = [];
  const logs: string[] = [];
  let asked = 0;
  const deps: HauntDeps = {
    run: fakeRun(scenario, calls),
    makeFetcher: () => fakeFetcher(fetched),
    confirm: async () => (asked++, true),
    log: (l) => logs.push(l),
    tmpRoot,
    nodeVersion: "v-test",
  };
  const opts: HauntOptions = {
    url: URL_OK,
    target: undefined,
    raise: false,
    yes: true,
    dryRun: false,
    keepTmp: false,
    root: repoRoot,
    date: "2026-12-03",
    ...over,
  };
  return { calls, fetched, deps, opts, asked: () => asked };
}

describe("haunt pipeline on the FIXTURE repository (offline)", () => {
  it("FIXTURE: green official fix is recommended with an overrides snippet and no swap", async () => {
    const t = setup("official-green");
    const r = await haunt(t.opts, t.deps);
    expect(r.kind).toBe("ledger");
    if (r.kind !== "ledger") return;
    expect(r.ledger.exitCode).toBe(0);
    expect(r.ledger.findings).toHaveLength(1);
    expect(r.ledger.findings[0]).toMatchObject({
      name: "fixture-vuln-dep",
      status: "RECOMMEND_OFFICIAL",
      patched: "1.0.5",
    });
    expect(r.ledger.findings[0]?.overridesSnippet).toContain('"fixture-vuln-dep": "1.0.5"');
    expect(r.ledger.findings[0]?.chain).toEqual(["fixture-app@1.0.0", "fixture-vuln-dep@1.0.0"]);
    expect(formatLedger(r.ledger)).not.toContain(REPLACED_LINE);
    expect(await readdir(tmpRoot)).toEqual([]);
  });

  it("FIXTURE: red official fix with no judged drop-in is STUCK, NO_REWRITE, exit 1, nothing swapped", async () => {
    const t = setup("official-red");
    const r = await haunt(t.opts, t.deps);
    if (r.kind !== "ledger") throw new Error("expected a ledger");
    expect(r.ledger.findings[0]).toMatchObject({ status: "NO_REWRITE" });
    expect(r.ledger.findings[0]?.official).toMatchObject({
      pass: 7,
      fail: 3,
      firstError: "TypeError: fixture is not a function",
    });
    expect(r.ledger.findings[0]?.official?.partial).toBeUndefined();
    expect(r.ledger.findings[0]?.caveat).toBeUndefined();
    expect(r.ledger.exitCode).toBe(1);
    const text = formatLedger(r.ledger);
    expect(text).toContain(
      "note: exit 1: 1 dependency(ies) ended without the official fix or a green swap: fixture-vuln-dep@1.0.0 NO_REWRITE",
    );
    expect(text).toMatch(/exit 1$/);
    expect(t.calls.some((c) => c.includes("file:"))).toBe(false);
  });

  it("FIXTURE: a red official fix under mocha --bail is marked partial and carries a caveat", async () => {
    const t = setup("official-red-bail");
    const r = await haunt(t.opts, t.deps);
    if (r.kind !== "ledger") throw new Error("expected a ledger");
    const f = r.ledger.findings[0];
    expect(f?.official).toMatchObject({ pass: 7, fail: 3, partial: PARTIAL_NOTE });
    expect(r.ledger.baseline?.partial).toBeUndefined();
    expect(f?.caveat).toContain("failed only in a run that stops at the first failure");
    const text = formatLedger(r.ledger);
    expect(text).toContain(
      "official fix 1.0.5: 7 pass, 3 fail (partial: suite stops at first failure, not totals)",
    );
    expect(text).toContain("caveat: the official fix 1.0.5 failed only in a run");
    expect(text).toContain("baseline npm test: 10 pass, 0 fail\n");
    expect(JSON.parse(JSON.stringify(r.ledger)).findings[0].official.partial).toBe(PARTIAL_NOTE);
    expect(r.ledger.exitCode).toBe(1);
  });

  it("FIXTURE: a drop-in whose latest verdict is RED is not swapped and its red cells are printed", async () => {
    const t = setup("official-red");
    await mkdir(join(repoRoot, "examples/fx/legacy"), { recursive: true });
    await mkdir(join(repoRoot, "examples/fx/modern"), { recursive: true });
    await mkdir(join(repoRoot, "tribunal/rounds/round-1"), { recursive: true });
    await writeFile(
      join(repoRoot, "examples/fx/legacy/package.upstream.json"),
      JSON.stringify({ name: "fixture-vuln-dep", version: "1.0.0" }),
    );
    await writeFile(join(repoRoot, "examples/fx/modern/dropin.cjs"), "module.exports = {};");
    await writeFile(
      join(repoRoot, "tribunal/rounds/round-1/matrix.json"),
      JSON.stringify({
        round: 1,
        rows: [
          {
            target: "fixture-vuln-dep",
            verdict: "RED (W2)",
            cells: { W2: { observed: "RED", summary: "fixture red cell" } },
          },
        ],
      }),
    );
    const r = await haunt(t.opts, t.deps);
    if (r.kind !== "ledger") throw new Error("expected a ledger");
    expect(r.ledger.findings[0]?.status).toBe("NOT_JUDGED");
    expect(formatLedger(r.ledger)).toContain("red cell W2 RED: fixture red cell");
    expect(t.calls.some((c) => c.startsWith("npm pack"))).toBe(false);
  });

  it("FIXTURE: a red that turns green on the single rerun is reported as a flake, not hidden", async () => {
    const t = setup("flaky-official");
    const r = await haunt(t.opts, t.deps);
    if (r.kind !== "ledger") throw new Error("expected a ledger");
    expect(r.ledger.findings[0]?.status).toBe("RECOMMEND_OFFICIAL");
    expect(r.ledger.notes.join("\n")).toContain(
      "1 earlier npm test run(s) were red (3 pass, 1 fail)",
    );
    expect(formatLedger(r.ledger)).toContain("note: fixture-vuln-dep@1.0.0 official fix");
  });

  it("FIXTURE: a red baseline stops with exit 1 before any scan", async () => {
    const t = setup("baseline-red");
    const r = await haunt(t.opts, t.deps);
    if (r.kind !== "ledger") throw new Error("expected a ledger");
    expect(r.ledger.exitCode).toBe(1);
    expect(r.ledger.findings).toEqual([]);
    expect(t.fetched).toEqual([]);
  });

  it("FIXTURE: each trial installs and tests in its own copy, never in the baseline tree", async () => {
    const t = setup("official-red");
    const cwds: string[] = [];
    const inner = t.deps.run;
    t.deps.run = async (cmd, args, opts) => {
      if (cmd === "npm") cwds.push(opts.cwd);
      return inner(cmd, args, opts);
    };
    await haunt(t.opts, t.deps);
    const [baseCi, baseTest, ...trial] = cwds;
    expect(baseCi).toBe(baseTest);
    expect(trial.length).toBeGreaterThan(0);
    for (const c of trial) expect(c).toBe(`${baseCi}-trial`);
  });

  it("FIXTURE: dev-only packages are not queried", async () => {
    const t = setup("official-green");
    await haunt(t.opts, t.deps);
    const body = t.fetched.find((u) => u.startsWith("body "));
    expect(body).toContain("fixture-leaf");
    expect(body).not.toContain("fixture-dev-only");
  });

  it("FIXTURE: the temporary clone is deleted when a step throws (R14.8)", async () => {
    const t = setup("test-throws");
    await expect(haunt(t.opts, t.deps)).rejects.toThrow("boom while testing");
    expect(await readdir(tmpRoot)).toEqual([]);
  });

  it("FIXTURE: --keep-tmp keeps the clone", async () => {
    const t = setup("official-green", { keepTmp: true });
    await haunt(t.opts, t.deps);
    expect((await readdir(tmpRoot)).length).toBe(1);
  });

  it("asks for confirmation unless --yes, and starts nothing when declined (R14.2)", async () => {
    const t = setup("official-green", { yes: false });
    t.deps.confirm = async () => false;
    const r = await haunt(t.opts, t.deps);
    expect(r).toMatchObject({ kind: "error", exitCode: 1 });
    expect(t.calls).toEqual([]);
    const y = setup("official-green");
    await haunt(y.opts, y.deps);
    expect(y.asked()).toBe(0);
  });

  it("--dry-run starts no process and makes no network call (R14.10)", async () => {
    const t = setup("official-green", { dryRun: true, yes: false });
    const r = await haunt(t.opts, t.deps);
    expect(r.kind).toBe("dry-run");
    expect(t.calls).toEqual([]);
    expect(t.fetched).toEqual([]);
    expect(t.asked()).toBe(0);
    expect(await readdir(tmpRoot)).toEqual([]);
  });

  it("rejects a bad URL or --target before any process starts (R14.11)", async () => {
    const bad = setup("official-green", { url: "https://gitlab.com/a/b" });
    expect(await haunt(bad.opts, bad.deps)).toMatchObject({ kind: "error" });
    const badTarget = setup("official-green", { target: "$(id)" });
    expect(await haunt(badTarget.opts, badTarget.deps)).toMatchObject({ kind: "error" });
    expect([...bad.calls, ...badTarget.calls]).toEqual([]);
  });

  it("passes every value to child processes as an argument array entry", async () => {
    const t = setup("official-green");
    await haunt(t.opts, t.deps);
    const clone = t.calls.find((c) => c.startsWith("git "));
    expect(clone).toContain("--depth 1 --branch v1.0.0 -- https://github.com/fixture/app.git");
  });
});
