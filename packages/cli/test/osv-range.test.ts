import { describe, expect, it } from "vitest";
import { affectedAmong, compareSemver, isAffected } from "../src/summon/osv-range.js";

describe("OSV semver ranges", () => {
  it("orders versions by semver precedence", () => {
    expect(
      ["1.10.0", "1.2.0", "1.2.0-beta.2", "1.2.0-beta.10", "0.9.9"].sort(compareSemver),
    ).toEqual(["0.9.9", "1.2.0-beta.2", "1.2.0-beta.10", "1.2.0", "1.10.0"]);
  });

  it("evaluates introduced/fixed and last_affected events", () => {
    const events = [{ introduced: "0" }, { fixed: "1.2.6" }];
    expect(isAffected("1.2.5", events)).toBe(true);
    expect(isAffected("1.2.6", events)).toBe(false);
    expect(isAffected("1.2.5", [{ introduced: "1.0.0" }, { last_affected: "1.2.5" }])).toBe(true);
    expect(isAffected("1.2.6", [{ introduced: "1.0.0" }, { last_affected: "1.2.5" }])).toBe(false);
    expect(isAffected("not-a-version", events)).toBe(false);
  });

  it("handles multiple intervals, as path-to-regexp advisories have", () => {
    const ranges = [
      [{ introduced: "0" }, { fixed: "0.1.10" }],
      [{ introduced: "2.0.0" }, { fixed: "3.3.0" }],
    ];
    expect(affectedAmong(["0.1.7", "0.1.10", "1.0.0", "2.4.0", "3.3.0"], ranges)).toEqual([
      "0.1.7",
      "2.4.0",
    ]);
  });
});
