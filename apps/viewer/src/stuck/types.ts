/** One Stuck List row. Mirrors the contract in .kiro/specs/15-final-push/design.md ("Census"). */
export interface StuckRow {
  id: string;
  package: string;
  legacy: string;
  officialFix: string;
  dependent: { name: string; tag: string; tests: number };
  legacyPass: number;
  officialPass: number;
  officialFail: number;
  firstError: string | null;
  weeklyDownloads: number;
  verdict: string;
  /** null when no rewrite exists for the package (every N row in the census). */
  necronomicon: { pass: number; round: number } | null;
  predictionHeld?: boolean;
  rerun: string;
  /** "local" or "ci:<run-id>". */
  source: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function num(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function str(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** Validate one untrusted row. Returns undefined when a required field is missing or mistyped. */
export function parseRow(value: unknown): StuckRow | undefined {
  if (!isRecord(value)) return undefined;
  const dependent = value["dependent"];
  const necro = value["necronomicon"];
  if (!isRecord(dependent)) return undefined;
  if (necro !== null && !isRecord(necro)) return undefined;
  const id = str(value["id"]);
  const pkg = str(value["package"]);
  const legacy = str(value["legacy"]);
  const officialFix = str(value["officialFix"]);
  const depName = str(dependent["name"]);
  const depTag = str(dependent["tag"]);
  const depTests = num(dependent["tests"]);
  const legacyPass = num(value["legacyPass"]);
  const officialPass = num(value["officialPass"]);
  const officialFail = num(value["officialFail"]);
  const weeklyDownloads = num(value["weeklyDownloads"]);
  const verdict = str(value["verdict"]);
  const necroPass = necro === null ? null : num(necro["pass"]);
  const necroRound = necro === null ? null : num(necro["round"]);
  const rerun = str(value["rerun"]);
  const source = str(value["source"]);
  if (
    id === undefined ||
    pkg === undefined ||
    legacy === undefined ||
    officialFix === undefined ||
    depName === undefined ||
    depTag === undefined ||
    depTests === undefined ||
    legacyPass === undefined ||
    officialPass === undefined ||
    officialFail === undefined ||
    weeklyDownloads === undefined ||
    verdict === undefined ||
    necroPass === undefined ||
    necroRound === undefined ||
    rerun === undefined ||
    source === undefined
  )
    return undefined;
  const firstError = str(value["firstError"]) ?? null;
  const held = value["predictionHeld"];
  return {
    id,
    package: pkg,
    legacy,
    officialFix,
    dependent: { name: depName, tag: depTag, tests: depTests },
    legacyPass,
    officialPass,
    officialFail,
    firstError,
    weeklyDownloads,
    verdict,
    necronomicon:
      necroPass === null || necroRound === null ? null : { pass: necroPass, round: necroRound },
    ...(typeof held === "boolean" ? { predictionHeld: held } : {}),
    rerun,
    source,
  };
}

export type ParsedList = { rows: StuckRow[] } | { error: string };

/** Accepts a bare array or `{ rows: [...] }`. Rejects the whole file if any row is malformed. */
export function parseStuckList(json: unknown): ParsedList {
  const list = Array.isArray(json) ? json : isRecord(json) ? json["rows"] : undefined;
  if (!Array.isArray(list)) return { error: "expected an array of rows" };
  const rows: StuckRow[] = [];
  for (const [index, item] of list.entries()) {
    const row = parseRow(item);
    if (!row) return { error: `row ${index + 1} is missing a field or has the wrong type` };
    rows.push(row);
  }
  return { rows };
}

/** Dependent tests that did not pass under the official fix, including tests that never ran. */
export function officialRed(row: StuckRow): number {
  return Math.max(row.officialFail, row.dependent.tests - row.officialPass);
}

/** A "Use the official fix" row: the official fix passes every dependent test. */
export function isUseOfficial(row: StuckRow): boolean {
  return row.officialFail === 0 && !row.verdict.toUpperCase().startsWith("STUCK");
}
