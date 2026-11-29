import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { coChangeClusters, mineScars, scarId, scarsToRequirements } from "../src/index.js";
import { exhumeRepo, readTree } from "../src/node.js";

describe("mineScars (R3.6-R3.8, R3.11)", () => {
  const subjects = [
    { hash: "1", subject: "fix: CVE-2020-7598 prototype pollution" },
    { hash: "2", subject: 'Revert "add feature"' },
    { hash: "3", subject: "docs: update readme" },
    { hash: "4", subject: "fix regression in parser" },
  ];

  it("selects scar-like subjects and derives stable ids", () => {
    const scars = mineScars(subjects, []);
    expect(scars.map((s) => s.kind).sort()).toEqual(["cve", "incident", "revert"]);
    expect(scars.some((s) => s.id === "CVE-2020-7598")).toBe(true);
    expect(scarId("x")).toBe(scarId("x"));
    expect(mineScars(subjects, [])).toEqual(scars);
  });

  it("merges seeds by id and locks requirements for scars with vectors", () => {
    const scars = mineScars(subjects, [
      {
        id: "CVE-2020-7598",
        title: "proto pollution",
        kind: "cve",
        source: "seed",
        regressionVector: ["--__proto__.polluted=1"],
        requirementIds: [],
      },
    ]);
    expect(scars.filter((s) => s.id === "CVE-2020-7598")).toHaveLength(1);
    const { requirements, scars: updated } = scarsToRequirements(scars);
    expect(requirements).toHaveLength(1);
    expect(requirements[0]).toMatchObject({ locked: true, scarId: "CVE-2020-7598" });
    expect(updated.find((s) => s.id === "CVE-2020-7598")?.requirementIds).toEqual([
      "R-CVE-2020-7598",
    ]);
  });
});

describe("coChangeClusters (R3.3)", () => {
  it("needs three shared commits", () => {
    const commit = (n: number) => ({ hash: String(n), subject: "s", files: ["a.js", "b.js"] });
    const known = new Set(["a.js", "b.js"]);
    expect(coChangeClusters([commit(1), commit(2)], known)).toEqual([]);
    expect(coChangeClusters([commit(1), commit(2), commit(3)], known)).toEqual([
      { a: "a.js", b: "b.js", commits: 3 },
    ]);
  });
});

describe("exhumeRepo (R3.1, R3.9, R3.10)", () => {
  it("is idempotent, skips node_modules, and refuses to clobber hand-written specs", async () => {
    const root = await mkdtemp(join(tmpdir(), "necro-ex-"));
    await mkdir(join(root, "src"), { recursive: true });
    await mkdir(join(root, "node_modules/x"), { recursive: true });
    await writeFile(join(root, "src/a.js"), "function a(){return 1}\n");
    await writeFile(join(root, "node_modules/x/i.js"), "function nope(){}\n");
    const tree = await readTree(root);
    expect(tree.ok && tree.value.map((f) => f.path)).toEqual(["src/a.js"]);

    const project = await mkdtemp(join(tmpdir(), "necro-proj-"));
    const first = await exhumeRepo(root, project, "cap");
    const designPath = join(project, ".kiro/specs/cap/design.md");
    const one = await readFile(designPath, "utf8");
    await exhumeRepo(root, project, "cap");
    expect(await readFile(designPath, "utf8")).toBe(one);
    expect(first.ok && first.value.report.gitAvailable).toBe(false);

    await writeFile(designPath, "# hand written\n");
    const again = await exhumeRepo(root, project, "cap");
    expect(again.ok && again.value.written).not.toContain(designPath);
    expect(await readFile(designPath, "utf8")).toBe("# hand written\n");
  });

  it("returns a typed error for a missing directory without writing", async () => {
    const result = await exhumeRepo("/nonexistent-necro-dir", tmpdir(), "cap");
    expect(result.ok).toBe(false);
  });
});
