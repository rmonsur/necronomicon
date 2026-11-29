// `npm run demo`: end-to-end proof of the Phase 1 and Phase 2 exit gates. No network, no API keys.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(ROOT, "packages/cli/dist/bin.js");
const results = [];

function run(args, opts = {}) {
  const r = spawnSync(process.execPath, [BIN, ...args], {
    encoding: "utf8",
    cwd: opts.cwd ?? ROOT,
    input: opts.input,
  });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}

// 1. Property suites (Phase 1 gate)
{
  const start = Date.now();
  const r = spawnSync("npx", ["vitest", "run", "--reporter=json"], {
    cwd: join(ROOT, "packages/core"),
    encoding: "utf8",
  });
  let summary = "";
  let ok = r.status === 0;
  try {
    const json = JSON.parse(r.stdout.slice(r.stdout.indexOf("{")));
    summary = `${json.numPassedTests}/${json.numTotalTests} tests, ${Date.now() - start}ms`;
    ok = ok && json.numFailedTests === 0;
  } catch {
    ok = false;
  }
  check("@necro/core property and unit suites", ok, summary);
}

// 2. Soft drift records in under 500ms and exits 0; locked scar breach exits 2
{
  const proj = mkdtempSync(join(tmpdir(), "necro-demo-"));
  const rel = "examples/optimist-resurrected/modern/src/optimist.ts";
  mkdirSync(dirname(join(proj, rel)), { recursive: true });
  cpSync(join(ROOT, rel), join(proj, rel));
  cpSync(join(ROOT, "examples/optimist-resurrected/seed.json"), join(proj, "seed.json"));
  run(["init", "--seed-file", "seed.json", "--root", proj]);

  const src = readFileSync(join(proj, rel), "utf8");
  writeFileSync(
    join(proj, rel),
    src.replace("Number.isNaN(num) ? value : num", "Number.isNaN(num) ? value : num + 0"),
  );
  const soft = run(["record", rel, "--root", proj, "--json"]);
  const softJson = JSON.parse(soft.out || "{}");
  check(
    "necro record: soft drift on a flexible clause, exit 0",
    soft.code === 0 && softJson.quarantined === 1 && softJson.elapsedMs < 500,
    `elapsed ${Number(softJson.elapsedMs).toFixed(1)}ms, quarantined=${softJson.quarantined}`,
  );
  check("necro gate: exit 0 on soft drift", run(["gate", "--root", proj]).code === 0);

  writeFileSync(join(proj, rel), src.replace("FORBIDDEN_SEGMENTS.has(segment)", "false"));
  run(["record", rel, "--root", proj]);
  const hard = run(["gate", "--root", proj]);
  check(
    "necro gate: exit 2 on mutated locked scar",
    hard.code === 2,
    hard.err.split("\n")[2]?.trim() ?? "",
  );
}

// 3. Transmute every provable target: Draft 1 (where one exists) is rejected, Draft 2 is proven,
//    the receipt is written and valid. The impure holdout must be refused with no receipt.
for (const [cap, draft] of [
  ["optimist-resurrected", "examples/optimist-resurrected/drafts/draft1-naive.ts"],
  ["jsonselect-resurrected", "examples/jsonselect-resurrected/drafts/draft1-naive.ts"],
  ["ms-resurrected", undefined],
  ["ini-resurrected", undefined],
]) {
  if (draft) {
    const d1 = run(["transmute", cap, "--modern", draft, "--json"]);
    const j1 = JSON.parse(d1.out || "{}");
    check(
      `${cap}: Draft 1 rejected`,
      d1.code === 1 && j1.verdict === "FAILED",
      `failed at trial #${j1.differential?.failedAtTrial}`,
    );
  }
  const d2 = run(["transmute", cap, "--json"]);
  const j2 = JSON.parse(d2.out || "{}");
  check(
    `${cap}: proven equivalent`,
    d2.code === 0 && j2.verdict === "VERIFIED_EQUIVALENT" && j2.facts.legacyImportsInModern === 0,
    `${j2.facts?.trials}/${j2.facts?.trials}, 0 legacy imports, ${j2.elapsedMs}ms`,
  );
  const rc = run(["receipt", cap, "--json"]);
  const receipt = readFileSync(join(ROOT, "examples", cap, "CONTRACT_DIFF.md"), "utf8");
  check(
    `${cap}: CONTRACT_DIFF.md is 15 lines and valid`,
    rc.code === 0 &&
      receipt.trimEnd().split("\n").length === 15 &&
      JSON.parse(rc.out).check === "VALID",
  );
}
{
  const refused = run(["transmute", "uuid-holdout", "--json"]);
  const rc = run(["receipt", "uuid-holdout"]);
  check(
    "uuid-holdout: impure legacy REFUSED, no receipt",
    refused.code === 1 &&
      JSON.parse(refused.out || "{}").verdict === "REFUSED" &&
      rc.code === 1 &&
      !existsSync(join(ROOT, "examples/uuid-holdout/CONTRACT_DIFF.md")),
  );
}

// 4. MCP server lists its seven tools over stdio
{
  const r = spawnSync(process.execPath, [join(ROOT, "scripts/mcp-smoke.mjs")], {
    encoding: "utf8",
    cwd: ROOT,
  });
  check("necronomicon-mcp: 7 tools over stdio", r.status === 0, r.stdout.trim().slice(0, 60));
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
