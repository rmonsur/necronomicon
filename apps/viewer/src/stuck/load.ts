import { FIXTURE_ROWS } from "./fixture";
import { parseStuckList, type StuckRow } from "./types";

export interface StuckLoad {
  rows: StuckRow[];
  /** "file" when public/stuck-list.json was read, "fixture" otherwise. */
  from: "file" | "fixture";
  /** Set when the file exists or was requested but could not be used. */
  problem?: string;
}

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Read /stuck-list.json from the same static site; fall back to the labelled local fixture. */
export async function loadStuckList(): Promise<StuckLoad> {
  let response: Response;
  try {
    response = await fetch(`${BASE}/stuck-list.json`, { cache: "no-cache" });
  } catch (e) {
    return {
      rows: FIXTURE_ROWS,
      from: "fixture",
      problem: `Could not request stuck-list.json (${e instanceof Error ? e.message : "network error"}).`,
    };
  }
  if (response.status === 404) return { rows: FIXTURE_ROWS, from: "fixture" };
  if (!response.ok) {
    return {
      rows: FIXTURE_ROWS,
      from: "fixture",
      problem: `stuck-list.json answered HTTP ${response.status}.`,
    };
  }
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return { rows: FIXTURE_ROWS, from: "fixture", problem: "stuck-list.json is not valid JSON." };
  }
  const parsed = parseStuckList(json);
  if ("error" in parsed) {
    return {
      rows: FIXTURE_ROWS,
      from: "fixture",
      problem: `stuck-list.json was rejected: ${parsed.error}.`,
    };
  }
  return { rows: parsed.rows, from: "file" };
}
