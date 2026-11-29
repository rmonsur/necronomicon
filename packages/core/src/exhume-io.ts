import { execFile } from "node:child_process";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { promisify } from "node:util";
import {
  GENERATED_MARKER,
  buildExhumeReport,
  renderDesignDoc,
  renderRequirementStubs,
  type Commit,
  type ExhumeReport,
  type SourceFile,
} from "./exhume.js";
import { hasForbiddenKey, type Scar } from "./model.js";
import type { Result } from "./result.js";
import { err, ok } from "./result.js";
import { mineScars } from "./scars.js";

const run = promisify(execFile);
const SOURCE = /\.(?:[cm]?js|jsx|tsx?)$/;
const SKIP_DIRS = new Set(["node_modules", "dist", ".git"]);

async function walk(root: string, dir: string, out: SourceFile[]): Promise<void> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) await walk(root, join(dir, entry.name), out);
    } else if (entry.isFile() && SOURCE.test(entry.name)) {
      const path = relative(root, join(dir, entry.name)).split(sep).join("/");
      out.push({ path, text: await readFile(join(dir, entry.name), "utf8") });
    }
  }
}

export async function readTree(root: string): Promise<Result<SourceFile[]>> {
  try {
    if (!(await stat(root)).isDirectory()) return err(`not a directory: ${root}`);
    const files: SourceFile[] = [];
    await walk(root, root, files);
    return ok(files.sort((a, b) => (a.path < b.path ? -1 : 1)));
  } catch {
    return err(`cannot read directory: ${root}`);
  }
}

/** Arguments are an array, never a shell string. Returns undefined when git is unavailable. */
export async function readGitLog(root: string): Promise<Commit[] | undefined> {
  try {
    const { stdout } = await run(
      "git",
      ["log", "--name-only", "--no-renames", "--format=%x1e%H%x1f%s"],
      { cwd: root, maxBuffer: 64 * 1024 * 1024 },
    );
    return stdout
      .split("\u001e")
      .filter((chunk) => chunk.trim() !== "")
      .map((chunk) => {
        const [head = "", ...rest] = chunk.split("\n");
        const [hash = "", subject = ""] = head.split("\u001f");
        return { hash, subject, files: rest.filter((l) => l.trim() !== "") };
      });
  } catch {
    return undefined;
  }
}

export interface ExhumeOutput {
  report: ExhumeReport;
  scars: Scar[];
  written: string[];
}

async function writeGenerated(path: string, text: string, force: boolean): Promise<boolean> {
  try {
    const existing = await readFile(path, "utf8");
    if (!existing.startsWith(GENERATED_MARKER) && !force) return false;
  } catch {
    // file does not exist yet
  }
  await mkdir(join(path, ".."), { recursive: true });
  await writeFile(path, text, "utf8");
  return true;
}

async function loadSeeds(root: string): Promise<Scar[]> {
  try {
    const parsed: unknown = JSON.parse(await readFile(join(root, "scars.seed.json"), "utf8"));
    if (!Array.isArray(parsed) || hasForbiddenKey(parsed)) return [];
    return parsed as Scar[];
  } catch {
    return [];
  }
}

/** Exhume `root` into `.kiro/specs/<cap>/{design,requirements.draft}.md` under `projectRoot`. */
export async function exhumeRepo(
  root: string,
  projectRoot: string,
  cap: string,
  force = false,
): Promise<Result<ExhumeOutput>> {
  const tree = await readTree(root);
  if (!tree.ok) return tree;
  const commits = await readGitLog(root);
  const report = buildExhumeReport(tree.value, commits);
  const scars = mineScars(commits ?? [], await loadSeeds(root));
  const dir = join(projectRoot, ".kiro", "specs", cap);
  const written: string[] = [];
  const outputs: [string, string][] = [
    [join(dir, "design.md"), renderDesignDoc(cap, report)],
    [join(dir, "requirements.draft.md"), renderRequirementStubs(cap, report)],
  ];
  for (const [path, text] of outputs) {
    if (await writeGenerated(path, text, force)) written.push(path);
  }
  return ok({ report, scars, written });
}
