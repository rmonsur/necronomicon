import { tmpdir } from "node:os";
import { createInterface } from "node:readline/promises";
import { bannerEnabled, readCliVersion, renderBanner } from "../banner.js";
import { flagString, type ParsedArgs } from "../args.js";
import type { Context } from "../context.js";
import { runProcess } from "../haunt/exec.js";
import { formatLedger } from "../haunt/ledger.js";
import { haunt as runHaunt } from "../haunt/pipeline.js";
import { createFetcher } from "../summon/summon-io.js";

async function askOnTerminal(question: string): Promise<boolean> {
  if (!process.stdin.isTTY) return false;
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  try {
    return /^y(es)?$/i.test((await rl.question(`${question} [y/N] `)).trim());
  } finally {
    rl.close();
  }
}

/** `npm run haunt -- <github-url>` (spec 14). Not published to npm, never called `necro haunt`. */
export async function haunt(args: ParsedArgs, ctx: Context): Promise<number> {
  const url = args.positionals[0];
  const usage =
    "usage: npm run haunt -- <github-url> [--target pkg] [--raise] [--yes] [--dry-run] [--json] [--no-banner] [--keep-tmp]";
  if (args.flags.has("help")) {
    ctx.out(usage);
    return 0;
  }
  if (url === undefined) {
    ctx.err(usage);
    return 1;
  }
  if (
    bannerEnabled({
      isTTY: process.stdout.isTTY,
      json: ctx.json,
      noBanner: args.flags.has("no-banner"),
      env: process.env,
    })
  )
    ctx.out(
      renderBanner({ columns: process.stdout.columns, version: readCliVersion(), useColor: true }),
    );
  const result = await runHaunt(
    {
      url,
      target: flagString(args, "target"),
      raise: args.flags.has("raise"),
      yes: args.flags.has("yes"),
      dryRun: args.flags.has("dry-run"),
      keepTmp: args.flags.has("keep-tmp"),
      root: ctx.root,
      date: ctx.today(),
    },
    {
      run: runProcess,
      makeFetcher: createFetcher,
      confirm: askOnTerminal,
      log: (line) => ctx.err(`haunt: ${line}`),
      tmpRoot: tmpdir(),
      nodeVersion: process.version,
    },
  );
  if (result.kind === "error") {
    ctx.err(`haunt: ${result.message}`);
    return result.exitCode;
  }
  if (result.kind === "dry-run") {
    ctx.out(
      ctx.json
        ? JSON.stringify({ dryRun: true, steps: result.steps })
        : [
            "haunt dry run, nothing was cloned, installed or fetched:",
            ...result.steps.map((s, i) => `  ${i + 1}. ${s}`),
          ].join("\n"),
    );
    return 0;
  }
  ctx.out(ctx.json ? JSON.stringify(result.ledger) : formatLedger(result.ledger));
  return result.ledger.exitCode;
}
