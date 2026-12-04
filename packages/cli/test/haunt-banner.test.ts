import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  COMPACT_SKULL,
  HERO_SKULL,
  STRAPLINE,
  bannerEnabled,
  colorizeSkull,
  readCliVersion,
  renderBanner,
} from "../src/banner.js";

const BIN = resolve(dirname(fileURLToPath(import.meta.url)), "../dist/bin.js");
// eslint-disable-next-line no-control-regex -- strips ANSI colour codes to measure visible width
const stripAnsi = (s: string): string => s.replace(/\x1b\[[0-9;]*m/g, "");
const tty = { isTTY: true, json: false, noBanner: false, env: {} };

describe("haunt banner (R14.1, R14.9)", () => {
  it("has the two arts at their documented sizes", () => {
    expect(HERO_SKULL).toHaveLength(22);
    expect(COMPACT_SKULL).toHaveLength(16);
    expect(Math.max(...HERO_SKULL.map((l) => [...l].length))).toBe(60);
    expect(Math.max(...COMPACT_SKULL.map((l) => [...l].length))).toBe(42);
  });

  it("is shown on an interactive terminal and suppressed by every documented rule", () => {
    expect(bannerEnabled(tty)).toBe(true);
    expect(bannerEnabled({ ...tty, isTTY: false })).toBe(false);
    expect(bannerEnabled({ ...tty, json: true })).toBe(false);
    expect(bannerEnabled({ ...tty, noBanner: true })).toBe(false);
    expect(bannerEnabled({ ...tty, env: { CI: "true" } })).toBe(false);
    expect(bannerEnabled({ ...tty, env: { NO_COLOR: "1" } })).toBe(false);
    expect(bannerEnabled({ ...tty, env: { CI: "" } })).toBe(true);
  });

  it("picks the 60-column art at 64 columns and the 42-column art below", () => {
    const at = (columns: number) =>
      stripAnsi(renderBanner({ columns, version: "1.2.3", useColor: true }));
    expect(at(64)).toContain(HERO_SKULL[0]);
    expect(at(120)).toContain(HERO_SKULL[5]);
    expect(at(63)).toContain(COMPACT_SKULL[0]);
    expect(at(63)).not.toContain(HERO_SKULL[5]);
    expect(at(50).split("\n").length).toBeLessThan(at(80).split("\n").length);
  });

  it("never exceeds the selected art width, spells NECRONOMICON and has no emoji", () => {
    for (const columns of [80, 64, 50, 42]) {
      const text = stripAnsi(renderBanner({ columns, version: "9.9.9", useColor: true }));
      const width = columns >= 64 ? 60 : 42;
      for (const line of text.split("\n")) expect([...line].length).toBeLessThanOrEqual(width);
      expect(text).toContain("NECRONOMICON 9.9.9");
      expect(text.replace(/NECRONOMICON/g, "")).not.toMatch(/NECRO\b/);
      expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
    }
    expect(stripAnsi(renderBanner({ columns: 80, version: "1", useColor: true }))).toContain(
      STRAPLINE,
    );
  });

  it("colours wings and skull in two tones only when asked", () => {
    const plain = colorizeSkull(["abcdef"], [2, 4], false);
    expect(plain).toBe("abcdef");
    const colored = colorizeSkull(["abcdef"], [2, 4], true);
    expect(colored).toContain("\x1b[38;2;139;115;155mab");
    expect(colored).toContain("\x1b[38;2;241;239;234mcd");
    expect(renderBanner({ columns: 80, version: "1", useColor: false })).not.toContain("\x1b");
  });

  it("reads the version from package.json", () => {
    expect(readCliVersion()).toMatch(/^\d+\.\d+\.\d+/);
  });

  it("does not print the banner when stdout is not a TTY, and never for record or gate", () => {
    const haunt = spawnSync(
      process.execPath,
      [BIN, "haunt", "https://github.com/o/r", "--dry-run"],
      { encoding: "utf8" },
    );
    expect(haunt.status).toBe(0);
    expect(haunt.stdout).not.toMatch(/[\u2800-\u28ff]/);
    for (const cmd of ["record", "gate"]) {
      const r = spawnSync(process.execPath, [BIN, cmd, "--root", "/nonexistent-necro-root"], {
        encoding: "utf8",
        input: "",
      });
      expect(r.stdout).not.toMatch(/[\u2800-\u28ff]/);
    }
  });
});
