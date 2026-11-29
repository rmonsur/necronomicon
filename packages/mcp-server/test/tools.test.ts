import { cp, mkdir, mkdtemp, readFile, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { bindRequirement, emptyMap, extractSymbols } from "@necro/core";
import { saveMap } from "@necro/core/node";
import { TOOLS, callTool, type ToolEnv } from "../src/index.js";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const byName = (name: string) => {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) throw new Error(`missing tool ${name}`);
  return tool;
};

async function call(name: string, args: unknown, env: ToolEnv) {
  const result = await callTool(byName(name) as never, args, env);
  return { isError: result.isError, data: JSON.parse(result.text) as Record<string, unknown> };
}

const SRC = "export function parse(a) { return a + 1; }\nexport function helper() { return 1; }\n";

async function smallProject(): Promise<ToolEnv> {
  const root = await mkdtemp(join(tmpdir(), "necro-mcp-"));
  await mkdir(join(root, "src"), { recursive: true });
  await writeFile(join(root, "src/x.ts"), SRC);
  const symbols = new Map([["src/x.ts", extractSymbols("src/x.ts", SRC)]]);
  let map = emptyMap();
  for (const [id, symbol, locked] of [
    ["R-LOCK", "parse", true],
    ["R-FLEX", "helper", false],
  ] as const) {
    const bound = bindRequirement(
      map,
      { id, text: id, locked, anchors: [{ file: "src/x.ts", symbol }] },
      symbols,
    );
    if (!bound.ok) throw new Error("bind failed");
    map = bound.value;
  }
  await saveMap(root, map);
  return { root, today: () => "2026-11-29" };
}

describe("tool surface (R5.9-R5.11)", () => {
  it("exposes exactly the seven documented tools", () => {
    expect(TOOLS.map((t) => t.name).sort()).toEqual([
      "check_drift",
      "check_swarm",
      "exhume_repo",
      "generate_receipt",
      "mine_scars",
      "supersede_req",
      "verify_transmutation",
    ]);
  });

  it("returns structured errors for invalid arguments and forbidden keys", async () => {
    const env = await smallProject();
    const bad = await call("supersede_req", { id: "R-FLEX" }, env);
    expect(bad.isError).toBe(true);
    expect(bad.data["error"]).toBe("invalid arguments");
    const extra = await call("check_drift", { file: "src/x.ts", surprise: 1 }, env);
    expect(extra.isError).toBe(true);
    const polluted = await call("check_drift", JSON.parse('{"__proto__": {"x": 1}}'), env);
    expect(polluted.isError).toBe(true);
  });

  it("rejects paths that escape the project root", async () => {
    const env = await smallProject();
    const result = await call("check_drift", { file: "../../etc/passwd" }, env);
    expect(result.isError).toBe(true);
  });
});

describe("drift and supersede tools", () => {
  it("reports soft drift as quarantined and locked drift as a breach", async () => {
    const env = await smallProject();
    await writeFile(join(env.root, "src/x.ts"), SRC.replace("return 1", "return 2"));
    const soft = await call("check_drift", { file: "src/x.ts" }, env);
    expect(soft.data).toMatchObject({ quarantined: 1, lockedBreaches: 0 });
    expect(soft.data["elapsedMs"]).toBeLessThan(500);

    await writeFile(join(env.root, "src/x.ts"), SRC.replace("a + 1", "a + 2"));
    const hard = await call("check_drift", { file: "src/x.ts" }, env);
    expect(hard.data).toMatchObject({ lockedBreaches: 1 });
  });

  it("supersede refuses locked clauses unless allowLocked", async () => {
    const env = await smallProject();
    expect((await call("supersede_req", { id: "R-LOCK", reason: "t" }, env)).isError).toBe(true);
    expect(
      (await call("supersede_req", { id: "R-LOCK", reason: "t", allowLocked: true }, env)).isError,
    ).toBe(false);
    expect(
      (await call("supersede_req", { id: "R-FLEX", reason: "t", replacement: "new" }, env)).isError,
    ).toBe(false);
  });
});

describe("transmutation tools on a copy of the optimist example", () => {
  async function exampleProject(): Promise<ToolEnv> {
    const root = await mkdtemp(join(tmpdir(), "necro-mcp-ex-"));
    await mkdir(join(root, ".kiro/necronomicon"), { recursive: true });
    await cp(
      join(REPO, "examples/optimist-resurrected"),
      join(root, "examples/optimist-resurrected"),
      {
        recursive: true,
      },
    );
    await cp(
      join(REPO, ".kiro/necronomicon/conformance"),
      join(root, ".kiro/necronomicon/conformance"),
      {
        recursive: true,
      },
    );
    await symlink(join(REPO, "node_modules"), join(root, "node_modules"), "dir");
    return { root, today: () => "2026-11-29" };
  }

  it("verifies Draft 2, issues a receipt, and refuses Draft 1", async () => {
    const env = await exampleProject();
    const good = await call(
      "verify_transmutation",
      { cap: "optimist-resurrected", trials: 300 },
      env,
    );
    expect(good.data["verdict"]).toBe("VERIFIED_EQUIVALENT");
    const receipt = await call("generate_receipt", { cap: "optimist-resurrected" }, env);
    expect(receipt.isError).toBe(false);
    const text = await readFile(
      join(env.root, "examples/optimist-resurrected/CONTRACT_DIFF.md"),
      "utf8",
    );
    expect(text.trimEnd().split("\n")).toHaveLength(15);

    const bad = await call(
      "verify_transmutation",
      {
        cap: "optimist-resurrected",
        modern: "examples/optimist-resurrected/drafts/draft1-naive.ts",
        trials: 300,
      },
      env,
    );
    expect(bad.data["verdict"]).toBe("FAILED");
    expect((await call("generate_receipt", { cap: "optimist-resurrected" }, env)).isError).toBe(
      true,
    );
  });
});
