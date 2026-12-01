import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const read = (path: string): string => readFileSync(join(ROOT, path), "utf8");
const json = (path: string): Record<string, unknown> =>
  JSON.parse(read(path)) as Record<string, unknown>;

const MANIFEST_FIELDS = new Set([
  "$schema",
  "name",
  "version",
  "description",
  "author",
  "homepage",
  "repository",
  "license",
  "keywords",
  "extensions",
]);

describe("power (agent-plugins v1.0.0, R6.1-R6.2, R6.7)", () => {
  it("plugin.json uses only the ten permitted fields and a valid name", () => {
    const manifest = json("power/plugin.json");
    for (const key of Object.keys(manifest)) expect(MANIFEST_FIELDS.has(key)).toBe(true);
    expect(manifest["$schema"]).toBe("https://agent-plugins.org/schemas/1.0.0/plugin.schema.json");
    const name = String(manifest["name"]);
    expect(name).toMatch(/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/);
    expect(name).not.toMatch(/--|\.\./);
    expect(name.length).toBeLessThanOrEqual(64);
    expect(
      Object.keys((manifest["author"] ?? {}) as object).every((k) =>
        ["name", "email", "url"].includes(k),
      ),
    ).toBe(true);
  });

  it("mcp.json declares necronomicon-mcp as a stdio server", () => {
    const mcp = json("power/mcp.json") as {
      $schema: string;
      mcpServers: Record<string, { type: string; command: string }>;
    };
    expect(mcp.$schema).toBe("https://agent-plugins.org/schemas/1.0.0/mcp.schema.json");
    expect(mcp.mcpServers["necronomicon-mcp"]?.type).toBe("stdio");
  });

  it("ships /exhume, /haunt, /transmute and /tribunal skills whose frontmatter name matches the folder", () => {
    for (const skill of ["exhume", "haunt", "transmute", "tribunal"]) {
      const text = read(`power/skills/${skill}/SKILL.md`);
      expect(text).toMatch(new RegExp(`^---\\nname: ${skill}\\ndescription: .+\\n---`));
    }
  });
});

describe("kiro configuration (R6.3-R6.8)", () => {
  it("necro-adversary denies modern code and web tools, writes only differential harnesses", () => {
    const agent = json(".kiro/agents/necro-adversary.json") as {
      excludedTools: string[];
      deniedPaths: string[];
      allowedPaths: { write: string[] };
      prompt: string;
    };
    expect(agent.excludedTools).toContain("web");
    expect(agent.deniedPaths).toEqual(
      expect.arrayContaining(["examples/**/modern/src/**", "modern/src/**"]),
    );
    expect(agent.allowedPaths.write).toEqual([
      ".kiro/necronomicon/conformance/**/*.differential.ts",
    ]);
    expect(agent.prompt).toMatch(/NEVER read or inspect modern\/src/);
    expect(json("power/skills/transmute/references/necro-adversary.json")).toEqual(agent);
  });

  it("hooks are schema v1 with the four required triggers", () => {
    const files = readdirSync(join(ROOT, ".kiro/hooks")).filter((f) => f.startsWith("necro-"));
    const triggers = new Set<string>();
    for (const file of files) {
      const hook = json(`.kiro/hooks/${file}`) as {
        version: string;
        hooks: { trigger: string; action: { type: string } }[];
      };
      expect(hook.version).toBe("v1");
      for (const h of hook.hooks) triggers.add(h.trigger);
    }
    expect([...triggers].sort()).toEqual(["PostFileSave", "PreTaskExec", "SessionStart", "Stop"]);
  });

  it("no steering file is inclusion: always", () => {
    for (const file of readdirSync(join(ROOT, ".kiro/steering"))) {
      const text = read(`.kiro/steering/${file}`);
      const frontMatter = /^---\n([\s\S]*?)\n---/.exec(text)?.[1];
      if (frontMatter === undefined)
        throw new Error(`${file} has no front matter (defaults to always)`);
      expect(frontMatter).not.toMatch(/inclusion:\s*always/);
      expect(frontMatter).toMatch(/inclusion:\s*(fileMatch|manual|auto)/);
    }
  });

  it("root .kiro is not gitignored", () => {
    expect(existsSync(join(ROOT, ".kiro"))).toBe(true);
    expect(read(".gitignore")).not.toMatch(/^\/?\.kiro\/?$/m);
  });
});
