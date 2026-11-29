import { resolve } from "node:path";
import { flagString, parseArgs, type ParsedArgs } from "./args.js";
import { drift } from "./commands/drift.js";
import { gate } from "./commands/gate.js";
import { init } from "./commands/init.js";
import { receipt } from "./commands/receipt.js";
import { record } from "./commands/record.js";
import { supersede } from "./commands/supersede.js";
import { transmute } from "./commands/transmute.js";
import type { Context } from "./context.js";

type Command = (args: ParsedArgs, ctx: Context) => Promise<number>;

const COMMANDS: ReadonlyMap<string, Command> = new Map([
  ["init", init],
  ["record", record],
  ["gate", gate],
  ["drift", drift],
  ["supersede", supersede],
  ["transmute", transmute],
  ["receipt", receipt],
]);

const HELP = `necro <command>

  init [--force] [--seed-file f]   create .kiro/necronomicon state
  record [file]                    re-hash a file (always exits 0; reads hook JSON on stdin)
  gate                             exit 2 on locked-scar breach or swarm collision
  drift [--summary]                show quarantined clauses
  supersede <id> [--reason r] [--replacement text] [--allow-locked]
  transmute <cap> [--modern file] [--trials n] [--seed n]
  receipt <cap>                    write CONTRACT_DIFF.md for a verified result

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
  const handler = COMMANDS.get(args.command);
  if (!handler) {
    (args.command === "help" || args.flags.has("help") ? deps.out : deps.err)(HELP);
    return args.command === "help" ? 0 : 1;
  }
  return handler(args, ctx);
}
