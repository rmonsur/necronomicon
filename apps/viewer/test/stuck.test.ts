import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIXTURE_ROWS } from "../src/stuck/fixture";
import { isUseOfficial, officialRed, parseStuckList } from "../src/stuck/types";

describe("stuck-list.json parsing", () => {
  it("accepts the M1 to M3 fixture as a bare array and as { rows }", () => {
    const bare = parseStuckList(JSON.parse(JSON.stringify(FIXTURE_ROWS)));
    const wrapped = parseStuckList({ rows: FIXTURE_ROWS });
    expect("rows" in bare && bare.rows.map((r) => r.id)).toEqual(["M1", "M2", "M3"]);
    expect("rows" in wrapped && wrapped.rows).toHaveLength(3);
  });

  it("rejects the whole file when one row is malformed", () => {
    const broken = [...FIXTURE_ROWS, { id: "M4", package: "x" }];
    expect(parseStuckList(broken)).toEqual({
      error: "row 4 is missing a field or has the wrong type",
    });
    expect(parseStuckList("nope")).toEqual({ error: "expected an array of rows" });
  });

  it("marks only rows whose official fix passes every test as use-official", () => {
    expect(FIXTURE_ROWS.map(isUseOfficial)).toEqual([false, true, true]);
    expect(FIXTURE_ROWS.every((r) => r.source === "local")).toBe(true);
  });

  it("accepts the generated public/stuck-list.json, where N rows have no rewrite", () => {
    const file: unknown = JSON.parse(
      readFileSync(new URL("../public/stuck-list.json", import.meta.url), "utf8"),
    );
    const parsed = parseStuckList(file);
    expect("rows" in parsed).toBe(true);
    if (!("rows" in parsed)) return;
    expect(parsed.rows.map((r) => r.id)).toEqual([
      "M1",
      "M2",
      "M3",
      "N1",
      "N2",
      "N3",
      "N4",
      "N5",
      "N6",
      "N7",
    ]);
    expect(parsed.rows.every((r) => r.source === "local")).toBe(true);
    expect(parsed.rows.filter((r) => r.necronomicon === null).map((r) => r.id)).toHaveLength(7);
  });

  it("counts tests that never ran under the official fix as red", () => {
    const [first] = FIXTURE_ROWS;
    expect(first).toBeDefined();
    if (!first) return;
    const row = { ...first, officialPass: 0, officialFail: 0 };
    expect(officialRed(row)).toBe(row.dependent.tests);
  });
});
