import { mkdtemp, mkdir, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  bindRequirement,
  detectCollisions,
  emptyMap,
  extractSymbols,
  supersede,
  type NecroMap,
} from "../src/index.js";
import {
  gateProject,
  initProject,
  loadMap,
  recordFile,
  resolveInside,
  saveMap,
} from "../src/node.js";

const SRC = "function parse(a){return a+1}\nfunction helper(){return 1}\n";

function bound(text = SRC): NecroMap {
  const symbols = new Map([["src/x.ts", extractSymbols("src/x.ts", text)]]);
  let map = emptyMap();
  const locked = bindRequirement(
    map,
    {
      id: "R-LOCK",
      text: "locked",
      locked: true,
      scarId: "CVE-1",
      anchors: [{ file: "src/x.ts", symbol: "parse" }],
    },
    symbols,
  );
  if (!locked.ok) throw new Error("bind failed");
  map = locked.value;
  const flex = bindRequirement(
    map,
    {
      id: "R-FLEX",
      text: "flex",
      locked: false,
      anchors: [{ file: "src/x.ts", symbol: "helper" }],
    },
    symbols,
  );
  if (!flex.ok) throw new Error("bind failed");
  return flex.value;
}

async function project(text = SRC): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "necro-"));
  await mkdir(join(root, "src"), { recursive: true });
  await writeFile(join(root, "src/x.ts"), text);
  await saveMap(root, bound(text));
  return root;
}

describe("drift io", () => {
  it("R2.1/R2.2 record is fast, rewrites files, and keeps bound status when unchanged", async () => {
    const root = await project();
    const out = await recordFile(root, "src/x.ts");
    expect(out.ok && out.value.elapsedMs).toBeLessThan(500);
    const map = await loadMap(root);
    expect(map.ok && map.value.requirements.every((r) => r.status === "bound")).toBe(true);
  });

  it("R2.3/R2.8 soft drift on a flexible clause exits 0, R2.7 locked breach exits 2", async () => {
    const root = await project();
    await writeFile(join(root, "src/x.ts"), SRC.replace("return 1", "return 2"));
    await recordFile(root, "src/x.ts");
    const soft = await gateProject(root);
    expect(soft.ok && soft.value.exitCode).toBe(0);
    expect(await readFile(join(root, ".kiro/necronomicon/quarantine.md"), "utf8")).toContain(
      "R-FLEX",
    );

    await writeFile(join(root, "src/x.ts"), SRC.replace("a+1", "a+2"));
    await recordFile(root, "src/x.ts");
    const hard = await gateProject(root);
    expect(hard.ok && hard.value.exitCode).toBe(2);
  });

  it("R2.4/R2.5 orphaned when symbol removed, bound again when restored", async () => {
    const root = await project();
    await writeFile(join(root, "src/x.ts"), "function helper(){return 1}\n");
    await recordFile(root, "src/x.ts");
    let map = await loadMap(root);
    expect(map.ok && map.value.requirements.find((r) => r.id === "R-LOCK")?.status).toBe(
      "orphaned",
    );
    await writeFile(join(root, "src/x.ts"), SRC);
    await recordFile(root, "src/x.ts");
    map = await loadMap(root);
    expect(map.ok && map.value.requirements.find((r) => r.id === "R-LOCK")?.status).toBe("bound");
  });

  it("R2.16 record without a map returns an error result and gate reports unreadable state", async () => {
    const root = await mkdtemp(join(tmpdir(), "necro-"));
    expect((await recordFile(root, "src/x.ts")).ok).toBe(false);
    expect((await gateProject(root)).ok).toBe(false);
  });

  it("R5.1 init refuses to overwrite without force", async () => {
    const root = await mkdtemp(join(tmpdir(), "necro-"));
    expect((await initProject(root, false)).ok).toBe(true);
    expect((await initProject(root, false)).ok).toBe(false);
    expect((await initProject(root, true)).ok).toBe(true);
  });

  it("R5.13 rejects paths that escape the root", () => {
    expect(resolveInside("/tmp/p", "../etc/passwd").ok).toBe(false);
    expect(resolveInside("/tmp/p", "src/a.ts").ok).toBe(true);
  });
});

describe("supersede and swarm", () => {
  it("R2.10/R2.12 supersedes a flexible clause and binds a replacement", () => {
    const map = bound();
    const next = extractSymbols("src/x.ts", SRC.replace("return 1", "return 2"));
    const result = supersede(map, "R-FLEX", {
      reason: "intentional change",
      at: "2026-11-29",
      replacementText: "new clause",
      currentSymbols: new Map([["src/x.ts", next]]),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.requirements.find((r) => r.id === "R-FLEX")?.status).toBe("superseded");
    expect(result.value.requirements.find((r) => r.id === "R-FLEX.v2")?.status).toBe("bound");
  });

  it("R2.14 detects a collision when two workers diverge differently", () => {
    const map = bound();
    const worker = (text: string): ReadonlyMap<string, ReturnType<typeof extractSymbols>> =>
      new Map([["src/x.ts", extractSymbols("src/x.ts", text)]]);
    const workers = new Map([
      ["A", worker(SRC.replace("a+1", "a+2"))],
      ["B", worker(SRC.replace("a+1", "a+3"))],
      ["C", worker(SRC)],
    ]);
    const collisions = detectCollisions(map, workers);
    expect(collisions).toHaveLength(1);
    expect(collisions[0]?.workers.map((w) => w.worker)).toEqual(["A", "B"]);
    const same = new Map([
      ["A", worker(SRC.replace("a+1", "a+2"))],
      ["B", worker(SRC.replace("a+1", "a+2"))],
    ]);
    expect(detectCollisions(map, same)).toHaveLength(0);
  });
});
