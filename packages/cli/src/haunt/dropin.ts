/** Pack a judged drop-in, install it through overrides, prove the swap and rerun tests (R14.5). */
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { TestCounts } from "./counts.js";
import type { RunFn } from "./exec.js";
import type { JudgedDropin } from "./judged.js";
import { checkLocation, treeHash, type SwapProof } from "./swap.js";
import { pinManifest, runTrial } from "./trial.js";

export interface DropinResult {
  counts: TestCounts;
  proof: SwapProof | undefined;
  error: string | undefined;
  flake?: string | undefined;
}

interface Ctx {
  d: { run: RunFn };
  o: { root: string };
  dir: string;
}

const NONE: TestCounts = { pass: null, fail: null, exitCode: null, firstError: undefined };

export async function dropinTrial(
  s: Ctx,
  judged: JudgedDropin,
  name: string,
): Promise<DropinResult> {
  const { run } = s.d;
  if (!existsSync(join(judged.dir, "package.json"))) {
    // examples/*/dropin is generated and git-ignored; build-dropins.mjs is the one builder.
    const built = await run("node", ["scripts/build-dropins.mjs", judged.cap], {
      cwd: s.o.root,
      timeoutMs: 120_000,
    });
    if (built.code !== 0 || !existsSync(join(judged.dir, "package.json")))
      return {
        counts: NONE,
        proof: undefined,
        error: `could not build the drop-in: ${built.stderr.trim().split("\n").pop() ?? ""}`,
      };
  }
  const packs = join(s.dir, "..", "dropin-pack");
  await mkdir(packs, { recursive: true });
  const packed = await run("npm", ["pack", "--silent", "--pack-destination", packs, judged.dir], {
    cwd: packs,
    timeoutMs: 120_000,
  });
  const tgzName = packed.stdout.trim().split("\n").pop() ?? "";
  if (packed.code !== 0 || tgzName === "")
    return {
      counts: NONE,
      proof: undefined,
      error: `npm pack failed: ${packed.stderr.trim().split("\n").pop() ?? ""}`,
    };
  const tgz = join(packs, tgzName);
  const contents = join(packs, "contents");
  await mkdir(contents, { recursive: true });
  const untar = await run("tar", ["xzf", tgz, "-C", contents, "--strip-components", "1"], {
    cwd: packs,
    timeoutMs: 60_000,
  });
  if (untar.code !== 0)
    return { counts: NONE, proof: undefined, error: "tar could not unpack the drop-in" };
  const expected = await treeHash(contents);
  let proof: SwapProof | undefined;
  const trial = await runTrial({
    dir: s.dir,
    run,
    dropLock: true,
    mutate: (m) => pinManifest(m, name, `file:${tgz}`, true),
    afterInstall: async (trialDir) => {
      proof = await checkLocation(trialDir, name, expected);
    },
  });
  return {
    counts: trial.counts,
    proof,
    error: trial.installError ? `install failed: ${trial.installError}` : undefined,
  };
}
