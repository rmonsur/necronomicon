import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TabIntro } from "../src/components/TabIntro";
import { TAB_INTROS, type TabKey } from "../src/content/tab-intros";

const KEYS: TabKey[] = ["exhume", "stuck", "tribunal", "replay", "prover", "specs", "drift"];

describe("tab intros", () => {
  it("has an entry for every tab", () => {
    expect(Object.keys(TAB_INTROS).sort()).toEqual([...KEYS].sort());
  });

  it("renders nothing for an empty body, so placeholder text never ships", () => {
    for (const tab of KEYS) {
      const out = TabIntro({ tab });
      if (TAB_INTROS[tab].body.trim() === "") expect(out).toBeNull();
      else expect(out).not.toBeNull();
    }
  });
});

describe("routes", () => {
  it("serves Exhume at / and /exhume/, and the Stuck List at /stuck/", () => {
    for (const page of ["page.tsx", "exhume/page.tsx", "stuck/page.tsx"]) {
      expect(existsSync(new URL(`../src/app/${page}`, import.meta.url))).toBe(true);
    }
  });
});
