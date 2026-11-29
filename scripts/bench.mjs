// `npm run bench`: measures the 5-package real-world benchmark. Nothing here is hand-typed.
// Writes docs/benchmark.json and docs/benchmark.md. Requires `npm run build`.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(ROOT, "packages/cli/dist/bin.js");
const RUNS = 30;

const PACKAGES = [
  {
    cap: "optimist-resurrected",
    label: "optimist 0.3.7 (MIT, 2014)",
    modern: "modern/src/optimist.ts",
  },
  {
    cap: "jsonselect-resurrected",
    label: "JSONSelect 0.4.0 (ISC, 2012)",
    modern: "modern/src/jsonselect.ts",
  },
  { cap: "ms-resurrected", label: "ms 0.7.1 (MIT)", modern: "modern/src/ms.ts" },
  { cap: "ini-resurrected", label: "ini 1.3.5 (ISC)", modern: "modern/src/ini.ts" },
  {
    cap: "uuid-holdout",
    label: "node-uuid 1.4.7 (MIT), impure holdout",
    legacyOnly: "legacy/src/uuid.js",
  },
];

const necro = (args, cwd = ROOT) =>
  spawnSync(process.execPath, [BIN, ...args], { encoding: "utf8", cwd });
const p95 = (xs) => [...xs].sort((a, b) => a - b)[Math.ceil(xs.length * 0.95) - 1];
const loc = (text) =>
  text.split("\n").filter((l) => l.trim() !== "" && !l.trim().startsWith("//")).length;

function measureRecord(pkg) {
  const proj = mkdtempSync(join(tmpdir(), "necro-bench-"));
  const target = pkg.legacyOnly ?? pkg.modern;
  const rel = `examples/${pkg.cap}/${target}`;
  mkdirSync(dirname(join(proj, rel)), { recursive: true });
  cpSync(join(ROOT, rel), join(proj, rel));
  const seed = join(ROOT, `examples/${pkg.cap}/seed.json`);
  const seedArgs = pkg.legacyOnly ? [] : ["--seed-file", "seed.json"];
  if (!pkg.legacyOnly) cpSync(seed, join(proj, "seed.json"));
  necro(["init", ...seedArgs, "--root", proj]);
  const logic = [];
  const wall = [];
  for (let i = 0; i < RUNS; i++) {
    const started = performance.now();
    const r = necro(["record", rel, "--root", proj, "--json"]);
    wall.push(performance.now() - started);
    logic.push(JSON.parse(r.stdout).elapsedMs);
  }
  return { logicP95: p95(logic), wallP95: p95(wall) };
}

const rows = [];
for (const pkg of PACKAGES) {
  const t = necro(["transmute", pkg.cap, "--json"]);
  let verdict;
  try {
    verdict = JSON.parse(t.stdout);
  } catch {
    throw new Error(`transmute ${pkg.cap} printed no JSON: ${t.stderr}`);
  }
  const legacyFile =
    pkg.legacyOnly ??
    JSON.parse(readFileSync(join(ROOT, `examples/${pkg.cap}/necro.config.json`), "utf8")).legacy
      .source;
  const legacyLoc = loc(readFileSync(join(ROOT, `examples/${pkg.cap}/${legacyFile}`), "utf8"));
  const record = measureRecord(pkg);
  const facts = verdict.facts;
  rows.push({
    package: pkg.label,
    verdict:
      verdict.verdict === "VERIFIED_EQUIVALENT"
        ? "VERIFIED EQUIVALENT"
        : verdict.verdict === "REFUSED"
          ? "REFUSED (honest holdout)"
          : verdict.verdict,
    legacyLocDeleted: verdict.verdict === "VERIFIED_EQUIVALENT" ? facts.legacyLoc : 0,
    legacyLocRetained: verdict.verdict === "VERIFIED_EQUIVALENT" ? 0 : legacyLoc,
    modernLoc: verdict.verdict === "VERIFIED_EQUIVALENT" ? facts.modernLoc : null,
    trials: verdict.verdict === "VERIFIED_EQUIVALENT" ? facts.trials : null,
    scars: facts ? facts.scarsGuarded : [],
    superseded: facts ? facts.superseded : [],
    refusalReasons: verdict.impurity?.map((f) => `${f.rule}: ${f.detail}`) ?? [],
    recordLogicP95Ms: Number(record.logicP95.toFixed(1)),
    recordProcessP95Ms: Math.round(record.wallP95),
    receiptWritten: false,
  });
  if (verdict.verdict === "VERIFIED_EQUIVALENT") {
    necro(["receipt", pkg.cap]);
    rows[rows.length - 1].receiptWritten = true;
  }
}

const header =
  "| Package | Verdict | Legacy LOC deleted | Modern TS LOC | Differential trials | Scars guarded | p95 `necro record` (logic / whole process) |";
const lines = [header, "| :-- | :-- | --: | --: | --: | :-- | --: |"];
for (const r of rows) {
  const scars = r.scars.length ? r.scars.join(", ") : r.refusalReasons.join("; ") || "none";
  lines.push(
    `| ${r.package} | **${r.verdict}** | ${r.legacyLocDeleted || `0 (${r.legacyLocRetained} retained)`} | ${r.modernLoc ?? "N/A"} | ${r.trials === null ? "Halted" : `${r.trials.toLocaleString("en-US")} / ${r.trials.toLocaleString("en-US")}`} | ${scars} | ${r.recordLogicP95Ms}ms / ${r.recordProcessP95Ms}ms |`,
  );
}
const note = `\n_Measured by \`npm run bench\` on ${process.platform}/${process.arch}, Node ${process.version}, ${RUNS} \`necro record\` runs per package. LOC counts non-blank, non-line-comment lines. "Logic" is the hashing and file rewrite reported by the command; "whole process" includes Node start-up and loading the TypeScript compiler._\n`;
mkdirSync(join(ROOT, "docs"), { recursive: true });
writeFileSync(
  join(ROOT, "docs/benchmark.json"),
  `${JSON.stringify({ node: process.version, platform: `${process.platform}/${process.arch}`, runs: RUNS, rows }, null, 2)}\n`,
);
writeFileSync(
  join(ROOT, "docs/benchmark.md"),
  `# 5-package benchmark\n\n${lines.join("\n")}\n${note}`,
);
console.log(lines.join("\n"));
