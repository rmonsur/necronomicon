import { describe, expect, it } from "vitest";
import {
  pickVersion,
  rankSlate,
  scoreCandidate,
  yearsBetween,
  type Candidate,
} from "../src/summon/score.js";

const base: Omit<Candidate, "score"> = {
  name: "a",
  version: "1.0.0",
  weeklyDownloads: 1000,
  publishedAt: "2016-01-01T00:00:00Z",
  yearsStale: 10,
  advisories: ["GHSA-x"],
  pure: true,
  impurity: [],
  source: "pool",
};

const cand = (over: Partial<Candidate>): Candidate => {
  const c = { ...base, ...over };
  return { ...c, score: scoreCandidate(c) };
};

describe("summon scoring (R9.3, R9.10)", () => {
  it("multiplies downloads by staleness, and zeroes impure or advisory-free candidates", () => {
    expect(scoreCandidate(base)).toBe(10000);
    expect(scoreCandidate({ ...base, pure: false })).toBe(0);
    expect(scoreCandidate({ ...base, advisories: [] })).toBe(0);
  });

  it("computes staleness in years from the snapshot date", () => {
    expect(yearsBetween("2016-01-01T00:00:00Z", "2026-01-01T00:00:00Z")).toBeCloseTo(10, 1);
    expect(yearsBetween("2030-01-01T00:00:00Z", "2026-01-01T00:00:00Z")).toBe(0);
    expect(yearsBetween("not a date", "2026-01-01T00:00:00Z")).toBe(0);
  });

  it("ranks by score with a stable name/version tie-break and respects the limit", () => {
    const ranked = rankSlate(
      [cand({ name: "b" }), cand({ name: "a" }), cand({ name: "c", weeklyDownloads: 5000 })],
      2,
    );
    expect(ranked.map((c) => c.name)).toEqual(["c", "a"]);
    expect(rankSlate([], 5)).toEqual([]);
  });

  it("picks the most-downloaded affected version", () => {
    expect(pickVersion(["0.1.7", "0.1.9"], { "0.1.7": 10, "0.1.9": 3 })).toEqual({
      version: "0.1.7",
      weeklyDownloads: 10,
    });
    expect(pickVersion([], {})).toBeUndefined();
  });
});
