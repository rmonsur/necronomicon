import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { stableStringify } from "@necro/core";
import { flagNumber, flagString, type ParsedArgs } from "../args.js";
import { emit, type Context } from "../context.js";
import { summon as runSummon } from "../summon/pipeline.js";
import { createFetcher } from "../summon/summon-io.js";

/** `necro summon`: objective, code-driven target discovery (spec 09). */
export async function summon(args: ParsedArgs, ctx: Context): Promise<number> {
  const out = flagString(args, "out");
  const include = (flagString(args, "include-list") ?? "").split(",").filter(Boolean);
  const cacheDir = resolve(ctx.root, flagString(args, "cache") ?? "tribunal/summon-cache");
  const snapshotAt = flagString(args, "snapshot-at") ?? ctx.today();
  const slate = await runSummon(createFetcher(cacheDir), {
    limit: flagNumber(args, "limit", 30),
    snapshotAt: snapshotAt.length === 10 ? `${snapshotAt}T00:00:00Z` : snapshotAt,
    include,
    pages: flagNumber(args, "pages", 3),
    concurrency: flagNumber(args, "concurrency", 6),
    log: ctx.err,
  });
  const text = stableStringify(slate);
  if (out !== undefined) {
    const path = resolve(ctx.root, out);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text, "utf8");
  }
  const lines = slate.ranked.map(
    (c, i) =>
      `${String(i + 1).padStart(2)}. ${c.name}@${c.version}  score=${c.score}  dl/wk=${c.weeklyDownloads}  stale=${c.yearsStale}y  ${c.advisories.join(",")}${c.pure ? "" : "  IMPURE"}`,
  );
  const explicit = slate.explicit.map(
    (c) =>
      `  * ${c.name}@${c.version}  score=${c.score}${c.pure ? "" : `  IMPURE (${c.impurity.join("; ")})`}${c.unscoredReason ? `  UNSCORED (${c.unscoredReason})` : ""}`,
  );
  emit(
    ctx,
    [
      `${slate.pool.packages} packages from ${slate.pool.advisories} advisories (${slate.pool.unscored} unscored)`,
      ...lines,
      ...(explicit.length ? ["explicit:", ...explicit] : []),
      ...(out ? [`wrote ${join(out)}`] : []),
    ].join("\n"),
    slate,
  );
  return 0;
}
