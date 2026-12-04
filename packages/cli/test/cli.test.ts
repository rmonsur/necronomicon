import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const BIN = resolve(dirname(fileURLToPath(import.meta.url)), "../dist/bin.js");
const SRC = "export function parse(a) { return a + 1; }\nexport function helper() { return 1; }\n";

function necro(root: string, args: string[], input?: string) {
  const result = spawnSync(process.execPath, [BIN, ...args, "--root", root], {
    encoding: "utf8",
    ...(input !== undefined ? { input } : {}),
  });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

async function project(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "necro-cli-"));
  await mkdir(join(root, "src"), { recursive: true });
  await writeFile(join(root, "src/x.ts"), SRC);
  await writeFile(
    join(root, "seed.json"),
    JSON.stringify({
      scars: [],
      requirements: [
        {
          id: "R-LOCK",
          text: "locked",
          locked: true,
          scarId: "S1",
          anchors: [{ file: "src/x.ts", symbol: "parse" }],
        },
        {
          id: "R-FLEX",
          text: "flex",
          locked: false,
          anchors: [{ file: "src/x.ts", symbol: "helper" }],
        },
      ],
    }),
  );
  expect(necro(root, ["init", "--seed-file", "seed.json"]).code).toBe(0);
  return root;
}

describe("necro CLI (spec 05)", () => {
  it("R5.4 gate is ok on a clean project", async () => {
    const root = await project();
    expect(necro(root, ["gate"]).code).toBe(0);
    expect(necro(root, ["drift", "--summary"]).out.trim()).toBe(
      "bound=2 quarantined=0 locked_breaches=0 collisions=0",
    );
  });

  it("R5.2/R5.3 record reads the saved path from hook stdin JSON and always exits 0", async () => {
    const root = await project();
    await writeFile(join(root, "src/x.ts"), SRC.replace("return 1", "return 2"));
    const hook = necro(root, ["record"], JSON.stringify({ tool_input: { file_path: "src/x.ts" } }));
    expect(hook.code).toBe(0);
    expect(hook.out).toMatch(/quarantined=1/);
    expect(necro(root, ["gate"]).code).toBe(0);
    expect(necro(root, ["record", "../outside.ts"]).code).toBe(0);
    expect(necro(root, ["record"], "not json").code).toBe(0);
    const empty = await mkdtemp(join(tmpdir(), "necro-cli-empty-"));
    expect(necro(empty, ["record", "a.ts"]).code).toBe(0);
  });

  it("R2.7 gate exits 2 when a locked scar drifts and names it", async () => {
    const root = await project();
    await writeFile(join(root, "src/x.ts"), SRC.replace("a + 1", "a + 2"));
    necro(root, ["record", "src/x.ts"]);
    const gate = necro(root, ["gate"]);
    expect(gate.code).toBe(2);
    expect(gate.err).toContain("HARD GATE — EXIT 2 BLOCKED");
    expect(gate.err).toContain("R-LOCK");
  });

  it("R2.11 supersede refuses locked clauses and accepts --allow-locked", async () => {
    const root = await project();
    expect(necro(root, ["supersede", "R-LOCK"]).code).toBe(1);
    expect(
      necro(root, ["supersede", "R-LOCK", "--allow-locked", "--reason", "intentional"]).code,
    ).toBe(0);
    expect(necro(root, ["supersede", "R-FLEX", "--replacement", "new text"]).code).toBe(0);
    const map = JSON.parse(await readFile(join(root, ".kiro/necronomicon/map.json"), "utf8")) as {
      requirements: { id: string; status: string }[];
    };
    expect(map.requirements.find((r) => r.id === "R-FLEX.v2")?.status).toBe("bound");
  });

  it("R5.12 --json prints one JSON document", async () => {
    const root = await project();
    expect(() => JSON.parse(necro(root, ["drift", "--summary", "--json"]).out)).not.toThrow();
  });

  it("R5.1 init refuses to overwrite without --force", async () => {
    const root = await project();
    expect(necro(root, ["init"]).code).toBe(1);
    expect(necro(root, ["init", "--force"]).code).toBe(0);
  });

  it("R10.2 tribunal-gate blocks an active round until its pre-registration is committed", async () => {
    const root = await project();
    const git = (...a: string[]) => spawnSync("git", a, { cwd: root, encoding: "utf8" });
    git("init", "-q");
    git("config", "user.email", "t@example.com");
    git("config", "user.name", "t");
    expect(necro(root, ["tribunal-gate"]).code).toBe(0);
    await mkdir(join(root, "tribunal/rounds/round-1"), { recursive: true });
    await writeFile(join(root, "tribunal/ACTIVE_ROUND"), "1\n");
    expect(necro(root, ["tribunal-gate"]).code).toBe(2);
    await writeFile(join(root, "tribunal/rounds/round-1/preregister.json"), "{}\n");
    expect(necro(root, ["tribunal-gate"]).code).toBe(2);
    git("add", "-A");
    git("commit", "-q", "-m", "pre-register");
    expect(necro(root, ["tribunal-gate"]).code).toBe(0);
    await writeFile(join(root, "tribunal/rounds/round-1/preregister.json"), '{"edited":true}\n');
    expect(necro(root, ["tribunal-gate"]).code).toBe(2);
  });

  it("prints help and fails on unknown commands", async () => {
    const root = await project();
    const help = necro(root, ["help"]);
    expect(help.code).toBe(0);
    expect(help.out).toContain(
      "haunt <github-url> [--target pkg] [--raise] [--yes] [--dry-run] [--json] [--no-banner] [--keep-tmp]",
    );
    expect(necro(root, ["bogus"]).code).toBe(1);
    const hauntHelp = necro(root, ["haunt", "--help"]);
    expect(hauntHelp.code).toBe(0);
    expect(hauntHelp.out).toContain("usage: npm run haunt -- <github-url>");
    expect(necro(root, ["haunt"]).code).toBe(1);
  });
});
