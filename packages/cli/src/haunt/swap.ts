/**
 * Swap proof: where every installed copy of a package lives and whether its files are exactly
 * the packed drop-in's.
 *
 * `installedCopies` and `treeHash` are copied, as TypeScript, from tribunal/witnesses/w3-strangers.mjs
 * (last changed in commit 45f2c88). The judge is read, never edited (spec 14 design). If W3's
 * hashing changes, update this copy and the note in the pull request.
 */
import { createHash } from "node:crypto";
import { lstat, readFile, readdir, realpath } from "node:fs/promises";
import { join, relative, sep } from "node:path";

export interface InstalledCopy {
  at: string;
  resolved: string;
}

/** Every installed copy of `pkg` under `dir/node_modules`, nested copies included. */
export async function installedCopies(dir: string, pkg: string): Promise<InstalledCopy[]> {
  const copies: InstalledCopy[] = [];
  const visit = async (nm: string): Promise<void> => {
    let names: string[];
    try {
      names = await readdir(nm);
    } catch {
      return;
    }
    for (const name of names) {
      if (name.startsWith(".")) continue;
      const entries = name.startsWith("@")
        ? (await readdir(join(nm, name))).map((n) => `${name}/${n}`)
        : [name];
      for (const entry of entries) {
        const at = join(nm, entry);
        if (entry === pkg) copies.push({ at: relative(dir, at), resolved: await realpath(at) });
        // A symlinked package is not descended into, so the drop-in's own tree is never
        // mistaken for the dependent's.
        if (!(await lstat(at)).isSymbolicLink()) await visit(join(at, "node_modules"));
      }
    }
  };
  await visit(join(dir, "node_modules"));
  return copies;
}

/** SHA-256 over a package tree's relative paths and contents, ignoring its node_modules. */
export async function treeHash(dir: string): Promise<string> {
  const files: string[] = [];
  const walk = async (d: string): Promise<void> => {
    for (const name of (await readdir(d)).sort()) {
      if (name === "node_modules") continue;
      const path = join(d, name);
      if ((await lstat(path)).isDirectory()) await walk(path);
      else files.push(path);
    }
  };
  await walk(dir);
  const hash = createHash("sha256");
  for (const f of files) {
    hash.update(relative(dir, f).split(sep).join("/"));
    hash.update("\0");
    hash.update(await readFile(f));
    hash.update("\0");
  }
  return hash.digest("hex");
}

export interface SwapProof {
  ok: boolean;
  expectedTreeSha256: string;
  copies: { at: string; treeSha256: string }[];
}

/** R14.5 location check: every installed copy must hold exactly the packed drop-in's files. */
export async function checkLocation(
  dir: string,
  pkg: string,
  expectedTreeSha256: string,
): Promise<SwapProof> {
  const found = await installedCopies(dir, pkg);
  const copies = await Promise.all(
    found.map(async (c) => ({ at: c.at, treeSha256: await treeHash(c.resolved) })),
  );
  return {
    ok: copies.length > 0 && copies.every((c) => c.treeSha256 === expectedTreeSha256),
    expectedTreeSha256,
    copies,
  };
}
