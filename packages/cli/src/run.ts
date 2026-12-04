import { resolve } from "node:path";
import { flagString, parseArgs, type ParsedArgs } from "./args.js";
import type { Context } from "./context.js";

type Command = (args: ParsedArgs, ctx: Context) => Promise<number>;

/** Commands load lazily so hooks (`record`, `gate`) never pay for the differential engine. */
const COMMANDS: ReadonlyMap<string, () => Promise<Command>> = new Map([
  ["init", async () => (await import("./commands/init.js")).init],
  ["record", async () => (await import("./commands/record.js")).record],
  ["gate", async () => (await import("./commands/gate.js")).gate],
  ["drift", async () => (await import("./commands/drift.js")).drift],
  ["supersede", async () => (await import("./commands/supersede.js")).supersede],
  ["transmute", async () => (await import("./commands/transmute.js")).transmute],
  ["receipt", async () => (await import("./commands/receipt.js")).receipt],
  ["summon", async () => (await import("./commands/summon.js")).summon],
  ["haunt", async () => (await import("./commands/haunt.js")).haunt],
  ["tribunal-gate", async () => (await import("./commands/tribunal-gate.js")).tribunalGate],
]);

const HELP = `necro <command>

  init [--force] [--seed-file f]   create .kiro/necronomicon state
  record [file]                    re-hash a file (always exits 0; reads hook JSON on stdin)
  gate                             exit 2 on locked-scar breach or swarm collision
  drift [--summary]                show quarantined clauses
  supersede <id> [--reason r] [--replacement text] [--allow-locked]
  transmute <cap> [--modern file] [--trials n] [--seed n]
  receipt <cap>                    write CONTRACT_DIFF.md for a verified result
  summon [--limit n] [--out f] [--include name@ver]... [--snapshot-at date]
                                   rank resurrection targets from public advisories (network)
  haunt <github-url> [--target pkg] [--raise] [--yes] [--dry-run] [--json] [--no-banner] [--keep-tmp]
                                   try the official fix, then a judged drop-in (network, runs the target's scripts)
  tribunal-gate                    exit 2 if the active Tribunal round is not pre-registered

Global flags: --root <dir>  --json`;

export interface RunDeps {
  cwd: string;
  out: (line: string) => void;
  err: (line: string) => void;
  today: () => string;
  readStdin: () => Promise<string>;
}

export async function run(argv: readonly string[], deps: RunDeps): Promise<number> {
  const args = parseArgs(argv);
  const ctx: Context = {
    root: resolve(deps.cwd, flagString(args, "root") ?? "."),
    json: args.flags.has("json"),
    out: deps.out,
    err: deps.err,
    today: deps.today,
    readStdin: deps.readStdin,
  };
  const load = COMMANDS.get(args.command);
  if (!load) {
    (args.command === "help" || args.flags.has("help") ? deps.out : deps.err)(HELP);
    return args.command === "help" ? 0 : 1;
  }
  return (await load())(args, ctx);
}
