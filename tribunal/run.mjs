#!/usr/bin/env node
// Tribunal cell runner: node tribunal/run.mjs --witness W1 --target path-to-regexp [--subject rewrite|legacy|control] [--round 1] [--out file]
//
// Subjects "legacy" and "control" (an upstream fixed release) are for developing witnesses.
// Subject "rewrite" refuses to run unless the round's preregister.json is committed and unmodified.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, loadTarget, sh, writeJson } from "./lib/common.mjs";
import { w0 } from "./witnesses/w0-self.mjs";
import { w1 } from "./witnesses/w1-author.mjs";
import { w2 } from "./witnesses/w2-healer.mjs";
import { w3 } from "./witnesses/w3-strangers.mjs";
import { w4 } from "./witnesses/w4-world.mjs";
import { w5 } from "./witnesses/w5-attacker.mjs";
import { w6 } from "./witnesses/w6-typesmith.mjs";

const WITNESSES = { W0: w0, W1: w1, W2: w2, W3: w3, W4: w4, W5: w5, W6: w6 };

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

/** R10.2: the rewrite may be judged only under a committed, unmodified pre-registration. */
export function assertPreregistered(round) {
  const file = `tribunal/rounds/round-${round}/preregister.json`;
  if (!existsSync(join(ROOT, file))) throw new Error(`${file} does not exist; pre-register first`);
  const tracked = sh("git", ["ls-files", "--error-unmatch", file], { cwd: ROOT });
  if (tracked.code !== 0) throw new Error(`${file} is not committed`);
  const dirty = sh("git", ["status", "--porcelain", "--", file], { cwd: ROOT });
  if (dirty.stdout.trim() !== "") throw new Error(`${file} has uncommitted changes`);
  // Frozen judges unchanged, and blind rewrites committed only after the pre-registration.
  const check = sh(
    process.execPath,
    [join(ROOT, "tribunal/preregister.mjs"), "--round", String(round), "--check"],
    {
      cwd: ROOT,
    },
  );
  if (check.code !== 0) throw new Error(check.stderr.trim() || check.stdout.trim());
}

async function main() {
  const witness = arg("witness");
  const targetId = arg("target");
  const subject = arg("subject", "rewrite");
  const round = Number(arg("round", "1"));
  const out = arg("out");
  if (!WITNESSES[witness] || !targetId) {
    console.error(
      "usage: node tribunal/run.mjs --witness W0..W6 --target <id> [--subject rewrite|legacy|control] [--round N] [--out file]",
    );
    process.exit(1);
  }
  if (!["rewrite", "legacy", "control"].includes(subject))
    throw new Error(`unknown subject ${subject}`);
  if (subject === "rewrite") assertPreregistered(round);
  const target = loadTarget(targetId);
  if (subject === "control" && !target.control)
    throw new Error(`${targetId} has no control release`);
  const startedAt = new Date().toISOString();
  let result;
  try {
    result = await WITNESSES[witness](target, subject);
  } catch (error) {
    result = {
      observed: "ERROR",
      detail: { error: error instanceof Error ? error.message : String(error) },
    };
  }
  const cell = {
    target: targetId,
    witness,
    subject,
    round,
    observed: result.observed,
    detail: result.detail,
    startedAt,
    finishedAt: new Date().toISOString(),
    runner: { node: process.version, platform: `${process.platform}/${process.arch}` },
    runUrl: process.env.GITHUB_RUN_ID
      ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
      : null,
  };
  if (out) writeJson(out, cell);
  console.log(
    JSON.stringify({ target: targetId, witness, subject, observed: cell.observed }, null, 0),
  );
  if (!out) console.log(JSON.stringify(cell.detail, null, 2).slice(0, 6000));
}

await main();
