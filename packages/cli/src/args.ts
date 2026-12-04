export interface ParsedArgs {
  command: string;
  positionals: string[];
  flags: Map<string, string | true>;
}

const VALUE_FLAGS = new Set([
  "root",
  "reason",
  "replacement",
  "modern",
  "trials",
  "seed",
  "seed-file",
  "cap",
  "out",
  "include",
  "limit",
  "cache",
  "snapshot-at",
  "pages",
  "concurrency",
  "round",
  "target",
]);

/** Flags that may repeat; values are joined with commas under `<name>-list`. */
const REPEATABLE = new Set(["include"]);

/** Minimal flag parser. Flags in VALUE_FLAGS consume the next token; others are booleans. */
export function parseArgs(argv: readonly string[]): ParsedArgs {
  const [command = "help", ...rest] = argv;
  const positionals: string[] = [];
  const flags = new Map<string, string | true>();
  for (let i = 0; i < rest.length; i++) {
    const token = rest[i] ?? "";
    if (!token.startsWith("--")) {
      positionals.push(token);
      continue;
    }
    const eq = token.indexOf("=");
    const name = token.slice(2, eq === -1 ? undefined : eq);
    let value: string | true;
    if (eq !== -1) value = token.slice(eq + 1);
    else if (VALUE_FLAGS.has(name)) value = rest[++i] ?? "";
    else value = true;
    flags.set(name, value);
    if (REPEATABLE.has(name) && typeof value === "string") {
      const previous = flags.get(`${name}-list`);
      flags.set(`${name}-list`, typeof previous === "string" ? `${previous},${value}` : value);
    }
  }
  return { command, positionals, flags };
}

export function flagString(args: ParsedArgs, name: string): string | undefined {
  const value = args.flags.get(name);
  return typeof value === "string" ? value : undefined;
}

export function flagNumber(args: ParsedArgs, name: string, fallback: number): number {
  const raw = flagString(args, name);
  const n = raw === undefined ? Number.NaN : Number(raw);
  return Number.isFinite(n) ? n : fallback;
}
