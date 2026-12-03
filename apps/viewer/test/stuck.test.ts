import { describe, expect, it } from "vitest";
import { FIXTURE_ROWS } from "../src/stuck/fixture";
import { isUseOfficial, parseStuckList } from "../src/stuck/types";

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
});
