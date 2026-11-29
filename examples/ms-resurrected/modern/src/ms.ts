/**
 * Clean-room duration parser and formatter. Intentional divergence (scar REDOS-MS): the number
 * pattern is unambiguous, so parsing is linear instead of quadratic on long digit strings.
 */

export interface MsInput {
  value: string | number;
  long: boolean;
}

const SECOND = 1000;
const MINUTE = SECOND * 60;
const HOUR = MINUTE * 60;
const DAY = HOUR * 24;
const YEAR = DAY * 365.25;

const UNITS: Readonly<Record<string, number>> = {
  years: YEAR,
  year: YEAR,
  yrs: YEAR,
  yr: YEAR,
  y: YEAR,
  days: DAY,
  day: DAY,
  d: DAY,
  hours: HOUR,
  hour: HOUR,
  hrs: HOUR,
  hr: HOUR,
  h: HOUR,
  minutes: MINUTE,
  minute: MINUTE,
  mins: MINUTE,
  min: MINUTE,
  m: MINUTE,
  seconds: SECOND,
  second: SECOND,
  secs: SECOND,
  sec: SECOND,
  s: SECOND,
  milliseconds: 1,
  millisecond: 1,
  msecs: 1,
  msec: 1,
  ms: 1,
};

const MAX_LENGTH = 10000;
// \d+(\.\d+)? | \.\d+ accepts the same strings as the legacy (\d+)?\.?\d+ without ambiguity.
const PATTERN =
  /^(\d+(?:\.\d+)?|\.\d+) *(milliseconds?|msecs?|ms|seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|years?|yrs?|y)?$/i;

function parse(text: string): number | undefined {
  if (text.length > MAX_LENGTH) return undefined;
  const match = PATTERN.exec(text);
  if (!match) return undefined;
  const n = parseFloat(match[1] ?? "");
  const unit = UNITS[(match[2] ?? "ms").toLowerCase()];
  return unit === undefined ? undefined : n * unit;
}

function short(ms: number): string {
  if (ms >= DAY) return `${Math.round(ms / DAY)}d`;
  if (ms >= HOUR) return `${Math.round(ms / HOUR)}h`;
  if (ms >= MINUTE) return `${Math.round(ms / MINUTE)}m`;
  if (ms >= SECOND) return `${Math.round(ms / SECOND)}s`;
  return `${ms}ms`;
}

function plural(ms: number, size: number, name: string): string | undefined {
  if (ms < size) return undefined;
  if (ms < size * 1.5) return `${Math.floor(ms / size)} ${name}`;
  return `${Math.ceil(ms / size)} ${name}s`;
}

function long(ms: number): string {
  return (
    plural(ms, DAY, "day") ||
    plural(ms, HOUR, "hour") ||
    plural(ms, MINUTE, "minute") ||
    plural(ms, SECOND, "second") ||
    `${ms} ms`
  );
}

export function run(input: MsInput): string | number | undefined {
  if (typeof input.value === "string") return parse(input.value);
  return input.long ? long(input.value) : short(input.value);
}
