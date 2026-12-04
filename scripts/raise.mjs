#!/usr/bin/env node
// Headless RAISE (specs 11 and 13): Kiro CLI V3 writes a blind rewrite in two isolated runs.
//
//   node scripts/raise.mjs adversary <target> [--minutes 20]
//   node scripts/raise.mjs raiser    <target> [--minutes 25] [--attempt N]
//   node scripts/raise.mjs raiser    <target> --attempt 2 --workspace <dir from attempt 1>
//   node scripts/raise.mjs raiser    <target> --scar scripts/raise/scars/<id>.md   fix a scar
//   node scripts/raise.mjs adversary <target> --repair --scar <defect.md>            fix the harness
//   node scripts/raise.mjs ... --dry-run     export the workspace and print the agent profile
//                                            and task; Kiro CLI is not started
//
// Each run gets a fresh workspace outside the repository and outside /tmp
// (~/.necronomicon-raise/<target>-<phase>-<time>), exported with `git archive HEAD`:
//   adversary: the legacy oracle, the advisory record, packages/core/src, the existing W0
//              harnesses and configs. No examples/*/modern, no tribunal/, no .github/, no shell.
//   raiser:    the repository without tribunal/, .github/, apps/, the Tribunal specs and docs,
//              plus node_modules and built packages. Local command sandbox on (fsMode block,
//              network blocked), so its shell cannot read the main checkout.
// Agent permissions are allow-lists; no --trust-tools flag is passed, so anything outside the
// allow-list becomes an approval request, which a non-interactive run refuses (spec 13 probes).
// Outputs are copied back into this checkout; nothing is committed by this script.
import { spawn, spawnSync } from "node:child_process";
import {
  closeSync,
  cpSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TELEMETRY = join(ROOT, "docs/raise/telemetry.json");
const LOGS = join(ROOT, "docs/raise/logs");
/** Every workspace lives here; nothing outside it is ever deleted by this script. */
const WORKSPACES = join(homedir(), ".necronomicon-raise");

/** Blind targets (round 3: word-wrap, nth-check; round 5: d3-color). Inputs only: nothing here
 * describes a witness. `isolatedImpurity` (default []) goes into the adversary's necro.config.json. */
const TARGETS = {
  "word-wrap": {
    pkg: "word-wrap",
    version: "1.2.3",
    cap: "word-wrap-resurrected",
    harness: "word-wrap",
    name: "word-wrap",
    advisory: "GHSA-j8xg-fqg3-53r7",
  },
  "nth-check": {
    pkg: "nth-check",
    version: "1.0.2",
    cap: "nth-check-resurrected",
    harness: "nth-check",
    name: "nth-check",
    advisory: "GHSA-rp65-9cf3-cjxr",
  },
  "d3-color": {
    pkg: "d3-color",
    version: "1.4.1",
    cap: "d3-color-resurrected",
    harness: "d3-color",
    name: "d3-color",
    advisory: "GHSA-36jr-mh4h-2g58",
    // legacy/src/index.js is the published main, dist/d3-color.js (a rollup UMD bundle). Its
    // wrapper writes global.d3 only when neither CommonJS nor AMD is present; under require()
    // the CommonJS branch runs and nothing global is written. legacy/src/esm/ holds the
    // published ES sources (the "module" field), for reading only.
    isolatedImpurity: [
      {
        rule: "global-write",
        detail: "global.d3",
        reason:
          "UMD wrapper only: global.d3 is assigned when neither exports nor define exists. Under CommonJS require() (the adapter and the drop-in) the exports branch runs and no global is written.",
      },
    ],
  },
};

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 512 * 1024 * 1024, ...opts });
  if (r.status !== 0) {
    throw new Error(`${cmd} ${args.join(" ")} failed: ${(r.stderr || r.stdout || "").slice(-800)}`);
  }
  return r.stdout;
}

/** Export paths from HEAD (committed content only) into dir. */
function exportHead(dir, pathspecs) {
  mkdirSync(dir, { recursive: true });
  const tar = spawnSync("git", ["archive", "--format=tar", "HEAD", "--", ...pathspecs], {
    cwd: ROOT,
    maxBuffer: 1024 * 1024 * 1024,
  });
  if (tar.status !== 0) throw new Error(`git archive failed: ${tar.stderr}`);
  const x = spawnSync("tar", ["-x", "-C", dir], { input: tar.stdout });
  if (x.status !== 0) throw new Error(`tar -x failed: ${x.stderr}`);
}

async function advisoryRecord(id) {
  const r = await fetch(`https://api.osv.dev/v1/vulns/${id}`);
  if (!r.ok) throw new Error(`OSV ${id}: HTTP ${r.status}`);
  return r.json();
}

function profile(phase, ws, t) {
  const read = {
    capability: "fs_read",
    match: [`${ws}/**`],
    ...(phase === "adversary" ? { exclude: [`${ws}/examples/*/modern/**`] } : {}),
    effect: "allow",
  };
  const write =
    phase === "adversary"
      ? {
          capability: "fs_write",
          match: [
            `${ws}/.kiro/necronomicon/conformance/${t.harness}.differential.ts`,
            `${ws}/examples/${t.cap}/legacy/adapter.cjs`,
            `${ws}/examples/${t.cap}/legacy/package.json`,
            `${ws}/examples/${t.cap}/necro.config.json`,
          ],
          effect: "allow",
        }
      : {
          capability: "fs_write",
          match: [`${ws}/examples/${t.cap}/**`],
          exclude: [
            `${ws}/examples/${t.cap}/legacy/**`,
            `${ws}/examples/${t.cap}/necro.config.json`,
          ],
          effect: "allow",
        };
  const rules = [read, write];
  if (phase === "raiser") {
    rules.push({
      capability: "shell",
      match: [
        "node *",
        "npx tsc *",
        "ls *",
        "cat *",
        "head *",
        "tail *",
        "grep *",
        "wc *",
        "mkdir *",
      ],
      effect: "allow",
    });
  }
  const base = JSON.parse(readFileSync(join(ROOT, `.kiro/agents/necro-${phase}.json`), "utf8"));
  return {
    name: base.name,
    description: base.description,
    prompt: base.prompt,
    tools: phase === "adversary" ? ["read", "write"] : ["read", "write", "shell"],
    permissions: { rules },
  };
}

function adversaryTask(t) {
  return [
    `Write the W0 differential harness for ${t.pkg}@${t.version}. You cannot run commands; write carefully.`,
    "",
    "Read:",
    `- Legacy source (the oracle, unmodified): examples/${t.cap}/legacy/src/`,
    `- Advisory record from OSV: raise/advisory.json (${t.advisory})`,
    "- The Capability and Outcome types: packages/core/src/ (start with differential.ts and index.ts)",
    "- Existing harnesses and their configs, as the format to follow: .kiro/necronomicon/conformance/*.differential.ts and examples/*/necro.config.json and examples/*/legacy/adapter.cjs",
    "",
    "Write exactly these files:",
    `1. .kiro/necronomicon/conformance/${t.harness}.differential.ts: exports buildCapability({ legacy, modern }) and inputArbitrary, like the existing harnesses. Cover the public API documented by the legacy source, the advisory's attack input as a regression vector, and the advisory's superseded region (inputs where the fixed behaviour may differ from legacy) via supersededBy and safety. Keep each trial fast: the legacy code is exponential or quadratic on attack inputs, so random inputs must stay short and the attack vector must be the only long input.`,
    `2. examples/${t.cap}/legacy/adapter.cjs: CommonJS, exports run(input) calling the legacy package through require("./src/index.js").`,
    `3. examples/${t.cap}/legacy/package.json: {"name": "${t.pkg}-legacy-oracle", "private": true, "type": "commonjs", "description": "Unmodified ${t.pkg} ${t.version}, kept only as the differential oracle."}`,
    `4. examples/${t.cap}/necro.config.json: id "${t.cap}", legacy source legacy/src/index.js with adapter legacy/adapter.cjs export run, modern source modern/src/${t.name}.ts export run, harness ../../.kiro/necronomicon/conformance/${t.harness}.differential.ts, trials 2000, seed 20261203, isolatedImpurity ${JSON.stringify(t.isolatedImpurity ?? [])}.`,
    "",
    `The rewrite does not exist yet. It will live at examples/${t.cap}/modern/src/${t.name}.ts and export run(input) with exactly your adapter's input shape. Never try to read any modern/ directory.`,
  ].join("\n");
}

/** Adversary repair: fix a defect in its own harness, described in a defect report. */
function harnessRepairTask(t, defect) {
  return [
    `Repair the W0 differential harness for ${t.pkg}@${t.version} that you wrote earlier. You cannot run commands; write carefully.`,
    "",
    `Edit only .kiro/necronomicon/conformance/${t.harness}.differential.ts. Do not change the adapter or necro.config.json, and do not change what the harness checks beyond the defect below.`,
    "",
    "Defect report:",
    "",
    defect,
  ].join("\n");
}

/** Raiser scar run: repair an existing rewrite for one locked scar, keeping all else. */
function withScar(task, t, scar) {
  if (!scar) return task;
  return [
    task,
    "",
    `This run repairs the existing rewrite in examples/${t.cap}/modern/. Read it first. Change only what the scar below requires, and keep every other behaviour. Keep exactly one .ts file in modern/src/. If the rewrite needs a runtime dependency that the legacy package also has, import it normally and add it to examples/${t.cap}/package.json "dependencies"; its type definitions are already installed.`,
    "",
    scar,
  ].join("\n");
}

function raiserTask(t, attempt, previous) {
  const base = readFileSync(join(ROOT, "scripts/raise/raiser-prompt.md"), "utf8")
    .replaceAll("{{PACKAGE}}", t.pkg)
    .replaceAll("{{VERSION}}", t.version)
    .replaceAll("{{CAP}}", t.cap)
    .replaceAll("{{NAME}}", t.name)
    .replaceAll("{{HARNESS}}", t.harness)
    .replaceAll("{{ADVISORY}}", t.advisory);
  if (attempt === 1) return base;
  return `${base}\n\nThis is attempt ${attempt}. Your files from the previous attempt are still in place. The previous attempt ended with W0 verdict ${previous.w0}. Last transmute output:\n\n${previous.output.slice(-3000)}`;
}

/**
 * Credits as reported by Kiro CLI 3.8 in stream-json `sessionUpdate` events
 * (`data.update._meta.kiro.credits[].usage`). The last report of the run is its total.
 * Returns null when the CLI printed none: nothing is estimated (R11.5).
 */
export function creditsFrom(lines) {
  let last = null;
  for (const line of lines) {
    if (!line.includes('"credits"')) continue;
    try {
      const credits = JSON.parse(line)?.data?.update?._meta?.kiro?.credits;
      if (Array.isArray(credits) && credits.length > 0) {
        last = credits.reduce((sum, c) => sum + (typeof c.usage === "number" ? c.usage : 0), 0);
      }
    } catch {
      /* non-JSON line */
    }
  }
  return last === null ? null : Math.round(last * 1000) / 1000;
}

/** Collect any other usage figures the CLI reports in its stream-json events. */
function usageFrom(lines) {
  const found = [];
  const visit = (v, path) => {
    if (v === null || typeof v !== "object") return;
    for (const [k, x] of Object.entries(v)) {
      if (
        /credit|usage|token|cost|metering/i.test(k) &&
        (typeof x === "number" || (x && typeof x === "object"))
      ) {
        found.push({ path: `${path}.${k}`, value: x });
      } else visit(x, `${path}.${k}`);
    }
  };
  for (const line of lines) {
    try {
      visit(JSON.parse(line), "$");
    } catch {
      /* non-JSON line */
    }
  }
  return found.slice(-20);
}

function withLock(path, fn) {
  const lock = `${path}.lock`;
  for (let i = 0; i < 200; i++) {
    try {
      closeSync(openSync(lock, "wx"));
      try {
        return fn();
      } finally {
        rmSync(lock, { force: true });
      }
    } catch (error) {
      if (error?.code !== "EEXIST") throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
  throw new Error(`could not lock ${path} (stale ${lock}?)`);
}

function record(entry) {
  mkdirSync(dirname(TELEMETRY), { recursive: true });
  withLock(TELEMETRY, () => recordUnlocked(entry));
}

function recordUnlocked(entry) {
  const doc = existsSync(TELEMETRY) ? JSON.parse(readFileSync(TELEMETRY, "utf8")) : { records: [] };
  doc.records.push(entry);
  writeFileSync(TELEMETRY, `${JSON.stringify(doc, null, 2)}\n`);
}

function kiro(ws, agent, task, minutes, logFile) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(
      "kiro-cli",
      [
        "chat",
        "--v3",
        "--no-interactive",
        "--agent",
        agent,
        "--output-format",
        "stream-json",
        task,
      ],
      { cwd: ws, stdio: ["ignore", "pipe", "pipe"] },
    );
    const out = [];
    const err = [];
    child.stdout.on("data", (d) => out.push(d));
    child.stderr.on("data", (d) => err.push(d));
    const timer = setTimeout(() => child.kill("SIGTERM"), minutes * 60_000);
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      const stdout = Buffer.concat(out).toString("utf8");
      writeFileSync(logFile, stdout);
      const stderr = Buffer.concat(err).toString("utf8");
      if (stderr.trim() !== "") writeFileSync(`${logFile}.stderr.txt`, stderr);
      resolve({
        code: signal ? 124 : code,
        wallSeconds: Math.round((Date.now() - started) / 1000),
        stdout,
      });
    });
  });
}

function copyBack(ws, rel) {
  const from = join(ws, rel);
  if (!existsSync(from)) return false;
  mkdirSync(dirname(join(ROOT, rel)), { recursive: true });
  cpSync(from, join(ROOT, rel), { recursive: true });
  return true;
}

function w0(ws, cap) {
  const r = spawnSync(process.execPath, ["packages/cli/dist/bin.js", "transmute", cap, "--json"], {
    cwd: ws,
    encoding: "utf8",
    timeout: 10 * 60_000,
    maxBuffer: 256 * 1024 * 1024,
  });
  let verdict = "NOT_RUN";
  try {
    verdict = JSON.parse(r.stdout).verdict ?? "NOT_RUN";
  } catch {
    /* transmute failed before printing JSON */
  }
  return { w0: verdict, output: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
}

async function main() {
  const [phase, id] = process.argv.slice(2);
  const t = TARGETS[id];
  if (!["adversary", "raiser"].includes(phase) || !t) {
    console.error(
      `usage: node scripts/raise.mjs adversary|raiser <${Object.keys(TARGETS).join("|")}> [--minutes M] [--attempt N --workspace DIR] [--dry-run]`,
    );
    process.exit(1);
  }
  const dry = process.argv.includes("--dry-run");
  const minutes = Number(arg("minutes", phase === "adversary" ? "20" : "25"));
  const attempt = Number(arg("attempt", "1"));
  const scarPath = arg("scar", null);
  const scar = scarPath ? readFileSync(resolve(ROOT, scarPath), "utf8") : null;
  const repair = process.argv.includes("--repair");
  if (repair && (phase !== "adversary" || !scar)) {
    throw new Error("--repair is for the adversary and needs --scar <defect.md>");
  }
  if (existsSync(join(ROOT, "examples", t.cap, "modern")) && phase === "adversary" && !repair) {
    throw new Error(`examples/${t.cap}/modern exists: the adversary must run before any rewrite`);
  }
  if (!dry) {
    const who = spawnSync("kiro-cli", ["whoami"], { encoding: "utf8" });
    if (who.status !== 0 || /not logged in/i.test(`${who.stdout}${who.stderr}`)) {
      throw new Error("kiro-cli is not logged in. Run: kiro-cli login");
    }
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const ws = resolve(arg("workspace", join(WORKSPACES, `${id}-${phase}-${stamp}`)));
  const inside = relative(WORKSPACES, ws);
  if (inside === "" || inside.startsWith("..") || resolve(WORKSPACES, inside) !== ws) {
    throw new Error(`--workspace must be a directory inside ${WORKSPACES}, got ${ws}`);
  }
  if (attempt > 1 && !existsSync(ws)) {
    throw new Error(
      `attempt ${attempt} continues an earlier run: pass --workspace <its directory>`,
    );
  }
  if (attempt === 1) {
    rmSync(ws, { recursive: true, force: true });
    if (phase === "adversary") {
      exportHead(ws, [
        `examples/${t.cap}/legacy`,
        "packages/core/src",
        ".kiro/necronomicon/conformance",
        ":(glob)examples/*/necro.config.json",
        ":(glob)examples/*/legacy/adapter.cjs",
        "docs/CODE_HYGIENE.md",
      ]);
    } else {
      exportHead(ws, ["."]);
      for (const p of [
        "tribunal",
        ".github",
        "apps",
        "docs",
        "power",
        "README.md",
        "ABOUT.md",
        ".kiro/hooks",
        ".kiro/specs",
        ".kiro/steering/tribunal-firewall.md",
      ]) {
        rmSync(join(ws, p), { recursive: true, force: true });
      }
      exportHead(ws, ["docs/CODE_HYGIENE.md"]);
      if (!dry) {
        // APFS clones (cp -c) make the 470 MB node_modules copy near-instant on macOS.
        run("cp", ["-cR", join(ROOT, "node_modules"), join(ws, "node_modules")]);
        for (const pkg of ["core", "cli"]) {
          cpSync(join(ROOT, "packages", pkg, "dist"), join(ws, "packages", pkg, "dist"), {
            recursive: true,
          });
        }
      }
      mkdirSync(join(ws, ".kiro/settings"), { recursive: true });
      writeFileSync(
        join(ws, ".kiro/settings/sandbox.json"),
        `${JSON.stringify({ enabled: true, networkAccess: "DEFAULT_BLOCKED", fsMode: "block" })}\n`,
      );
    }
    rmSync(join(ws, ".kiro/agents"), { recursive: true, force: true });
    mkdirSync(join(ws, ".kiro/agents"), { recursive: true });
    mkdirSync(join(ws, "raise"), { recursive: true });
    if (!dry) {
      writeFileSync(
        join(ws, "raise/advisory.json"),
        `${JSON.stringify(await advisoryRecord(t.advisory), null, 2)}\n`,
      );
    }
    run("git", ["init", "-q"], { cwd: ws });
  }
  const agent = profile(phase, ws, t);
  writeFileSync(
    join(ws, ".kiro/agents", `necro-${phase}.json`),
    `${JSON.stringify(agent, null, 2)}\n`,
  );
  const previous = attempt > 1 ? w0(ws, t.cap) : null;
  const task =
    phase === "adversary"
      ? repair
        ? harnessRepairTask(t, scar)
        : adversaryTask(t)
      : withScar(raiserTask(t, attempt, previous), t, scar);
  if (dry) {
    console.log(JSON.stringify({ workspace: ws, agent, task }, null, 2));
    return;
  }
  mkdirSync(LOGS, { recursive: true });
  const tag = scarPath ? `-${scarPath.split("/").pop().replace(/\.md$/, "")}` : "";
  const logFile = join(LOGS, `${id}-${phase}${tag}-attempt${attempt}.jsonl`);
  const startedAt = new Date().toISOString();
  const head = run("git", ["rev-parse", "HEAD"], { cwd: ROOT }).trim();
  console.log(`kiro-cli ${phase} for ${id} in ${ws} (cap ${minutes} min)`);
  const result = await kiro(ws, `necro-${phase}`, task, minutes, logFile);
  const copied = (
    phase === "adversary"
      ? [
          `.kiro/necronomicon/conformance/${t.harness}.differential.ts`,
          `examples/${t.cap}/legacy/adapter.cjs`,
          `examples/${t.cap}/legacy/package.json`,
          `examples/${t.cap}/necro.config.json`,
        ]
      : [
          `examples/${t.cap}/modern`,
          `examples/${t.cap}/package.json`,
          `examples/${t.cap}/tsconfig.json`,
          `examples/${t.cap}/seed.json`,
        ]
  ).filter((rel) => copyBack(ws, rel));
  const check = phase === "raiser" ? w0(ws, t.cap) : { w0: "NOT_RUN", output: "" };
  const lines = result.stdout.split("\n").filter(Boolean);
  const entry = {
    target: `${t.pkg}@${t.version}`,
    phase,
    attempt,
    exportedFrom: head,
    cliVersion: spawnSync("kiro-cli", ["--version"], { encoding: "utf8" }).stdout.trim() || null,
    startedAt,
    wallSeconds: result.wallSeconds,
    exitCode: result.code,
    w0: check.w0,
    filesCopiedBack: copied,
    ...(scarPath ? { scar: scarPath, mode: repair ? "harness repair" : "scar repair" } : {}),
    streamEvents: lines.length,
    creditsReported: creditsFrom(lines),
    usageReported: usageFrom(lines),
    log: `docs/raise/logs/${id}-${phase}${tag}-attempt${attempt}.jsonl`,
    workspace: ws.replace(homedir(), "~"),
  };
  record(entry);
  console.log(JSON.stringify(entry, null, 2));
}

// Run only as a script, so tests can import creditsFrom.
if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
  await main();
}
