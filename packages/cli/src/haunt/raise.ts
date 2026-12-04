/**
 * `--raise` (R14.6): pre-registration first, then scripts/raise.mjs. Never run for real in the
 * Lane D work; the result is always labelled unjudged. Package names reach the child process
 * only as argument-array entries after `isPackageName` validation in the pipeline.
 */
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { RunFn } from "./exec.js";
import { isPackageName } from "./url.js";

export const UNJUDGED = "unjudged until a Tribunal round runs";

export async function raiseFor(
  run: RunFn,
  root: string,
  name: string,
): Promise<{ ran: boolean; message: string }> {
  if (!isPackageName(name)) return { ran: false, message: "raise blocked: invalid package name" };
  const activeFile = join(root, "tribunal/ACTIVE_ROUND");
  const round = existsSync(activeFile) ? (await readFile(activeFile, "utf8")).trim() : "";
  if (!/^\d+$/.test(round))
    return {
      ran: false,
      message:
        "raise blocked: tribunal/ACTIVE_ROUND is missing, so there is no pre-registration to check",
    };
  const pre = await run("node", ["tribunal/preregister.mjs", "--round", round, "--check"], {
    cwd: root,
    timeoutMs: 120_000,
  });
  if (pre.code !== 0)
    return {
      ran: false,
      message: `raise blocked: round ${round} is not pre-registered for ${name} (a human writes the expectations first)`,
    };
  for (const phase of ["adversary", "raiser"]) {
    const r = await run("node", ["scripts/raise.mjs", phase, name], {
      cwd: root,
      timeoutMs: 60 * 60_000,
    });
    if (r.code !== 0)
      return {
        ran: false,
        message: `raise ${phase} failed for ${name}: ${r.stderr.trim().split("\n").pop() ?? ""}`,
      };
  }
  return { ran: true, message: `rewrite written by scripts/raise.mjs; ${UNJUDGED}` };
}
