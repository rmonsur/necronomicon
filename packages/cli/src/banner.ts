import { readFileSync } from "node:fs";

/**
 * Winged-skull banner for `npm run haunt` (spec 14, R14.1 and R14.9).
 *
 * The two Braille arts and the dual-tone colouriser are copied unchanged from
 * necronomicon-final-tasks.md section 6.3. Provenance of the art is an open human item
 * (checklist H2); the README does not describe it as original.
 */

/** 60 columns by 22 lines. Wings are columns 0..20 and 40..59, the skull is 21..39. */
export const HERO_SKULL: readonly string[] = [
  "⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢦⣄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣠⠖",
  "⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠐⠒⢲⠤⢟⡿⣌⢻⡆⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡴⡟⣩⢿⠳⢖⡒⠒",
  "⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⣀⡤⣤⡘⣯⣛⢧⡒⡌⢣⠆⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠸⡑⢥⢚⡽⢫⣝⠦⣤⣤⣀⡀",
  "⠀⠀⠀⠀⠀⠀⢀⡤⣞⠿⢞⣳⢦⡻⢖⠇⡢⢇⠜⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠉⠂⡺⢄⠛⠾⡳⣆⣳⠛⡿⡶⣄⡀",
  "⠀⠀⠀⠀⣀⢤⢛⣩⢍⡦⠟⠭⣦⡙⢿⡂⣵⠋⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠙⣦⢘⡟⣳⡬⠝⠿⣄⠹⣍⠻⢤",
  "⠀⠀⠀⣠⢎⡔⣞⣵⠞⣡⡟⣞⡱⠔⢞⣰⡯⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢿⡂⡳⢠⢍⣫⢷⣪⠻⣞⣷⢨⡹⣄",
  "⠀⠀⢈⡴⢫⡔⣩⡞⣼⢽⢼⢣⡟⣭⠜⡬⣗⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⣻⢱⢡⣏⢾⡩⣇⡧⣷⢻⡌⢧⣙⢦⡑",
  "⠀⠀⡩⢒⣧⡞⡝⣴⢏⡟⣬⢳⡎⡱⢊⠵⡘⢦⡁⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⡀⣀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⢦⢃⡞⣄⢊⣳⠍⣇⣳⠽⣆⢻⢦⣽⡂⠽",
  "⠀⢰⡑⣾⡛⡼⡱⡞⣨⣙⡴⣸⡳⣅⡿⣌⢧⡈⢶⢢⡄⠀⠀⣠⠔⣢⣍⣾⣷⣿⣾⣿⣯⣕⣂⠤⣀⠀⠀⣠⠴⣙⠆⡞⡤⢻⢌⣞⣣⣡⠍⣇⢭⢣⣧⢻⣧⢘⡄",
  "⠀⣿⡀⣿⣹⢳⣇⠿⡴⣧⣟⡳⣼⢣⣜⢼⢢⢳⡀⢣⠹⣡⠞⣤⣾⣷⣿⣿⣿⣿⣿⣿⣿⣿⣿⣷⣦⠱⡌⢃⠛⢄⡞⡜⡧⣏⡾⣦⢹⣮⢳⢮⣷⢺⣭⢷⢻⠐⣿",
  "⢸⣳⠅⢣⡇⣿⢸⣯⢹⡖⣯⢽⡋⣼⢺⡚⣉⢦⠵⣲⢡⡇⢾⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⡷⢸⡆⣯⠜⡴⢋⠳⡞⣤⢻⡝⡾⢍⣿⢞⡇⣿⢸⡞⠨⣟⡆",
  "⠼⣯⢘⠸⡷⡜⣇⠿⡸⡇⢯⡸⣽⢳⡌⣳⢏⡶⠖⣩⢼⠀⢣⢹⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⠏⡘⢀⡇⡞⢸⠶⣻⣙⢤⡻⣭⢇⠿⡌⣿⢸⣹⢲⣏⡇⡆⢿⡇",
  "⠘⡇⡼⢈⢧⢳⣹⣧⠧⡽⣼⡇⣿⢘⡇⣏⢦⡥⣟⣲⠭⠀⢸⣖⣿⣿⣿⣭⣝⡡⢭⣹⣯⣿⣿⣿⣢⡇⠀⡽⣞⡵⣪⡕⡺⢼⡡⢿⢸⣧⣛⢶⣟⡾⣹⡔⢡⢻⢸⠇",
  "⠈⣇⠟⣎⢨⡏⢶⡋⣧⠳⢼⡃⢽⡈⣷⠛⣦⠹⣮⢝⢯⠀⠛⠉⠛⠛⠙⠻⠿⠷⠾⠿⠛⠙⠛⠉⠉⠙⠀⡟⣵⡹⢃⣾⢻⠼⡅⣏⡸⣇⢚⡜⡾⢡⡷⢸⡜⢸⢺⠁",
  "⠀⢯⢹⢘⢲⣗⠨⡗⣆⢻⡏⣼⢘⡱⣎⢳⢉⠖⡇⠘⢯⢀⠀⠀⠀⠀⠀⠀⠀⣠⣄⠀⠀⠀⠀⠀⠀⠀⡄⡻⠁⠹⢣⠜⡭⢾⡑⡣⣗⢣⣟⡴⠣⡽⢡⡗⣮⢹⣹",
  "⠀⠘⡾⡈⡞⣎⠇⣏⢮⢗⠣⢾⡌⢧⠹⡀⠀⠃⠀⠀⠀⡘⣇⠀⠀⠀⠀⠀⣠⠛⠛⣄⠀⠀⠀⠀⢀⣸⡁⠀⠀⠀⠈⠀⢠⠏⡼⢱⡇⢺⡼⢰⢣⢻⢱⢜⡃⣞⠇",
  "⠀⠀⠱⣁⢒⢏⠹⣼⠘⡾⡌⠎⣧⠘⡄⠑⠀⠀⠀⠀⠀⠙⠿⠿⡷⠾⢵⣾⠃⠀⠀⠘⣷⠿⠾⢾⠿⡻⠍⠀⠀⠀⠀⠀⠂⢠⠇⡾⠈⣿⠐⡸⠎⡟⡞⣬⢣⠏",
  "⠀⠀⠀⢹⡌⢞⡄⢳⡆⢱⢳⠀⠹⡆⠙⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⠀⢦⠹⣄⢄⠠⣤⠏⡔⠀⡀⠀⠀⠀⠀⠀⠀⠀⠀⡰⠃⢰⠃⢸⠇⢠⢏⢁⡽⢁⡖⡸",
  "⠀⠀⠀⠀⢳⡈⢖⠀⠻⡄⠊⢧⠀⠘⡄⠀⠀⠀⠀⠀⠀⠀⠀⠈⠆⡇⠨⣓⠻⠻⠟⣏⢞⡡⢸⠐⠁⠀⠀⠀⠀⠀⠀⠀⠀⡠⠃⢠⠏⢀⡏⠂⡼⠁⡞⠀⠁",
  "⠀⠀⠀⠀⠀⠡⠈⣇⠀⠳⡀⠈⢧⡀⠈⢂⠀⠀⠀⠀⠀⠀⠀⠀⢼⢣⡀⢈⡙⠛⠛⣉⠠⢀⡔⡏⠀⠀⠀⠀⠀⠀⠀⠀⠔⠁⣠⠇⢠⠚⠀⣸⠁⠸⠁",
  "⠀⠀⠀⠀⠀⠀⠁⠀⠄⠀⠻⡄⠀⠙⢦⡀⠐⠀⠀⠀⠀⠀⠀⠀⠀⠡⣜⣧⣬⣥⢯⣴⣦⣋⠜⠀⠀⠀⠀⠀⠀⠀⠠⠈⢀⠖⠁⢠⠎⠀⡔⠁⢀⠁",
  "⠀⠀⠀⠀⠀⠀⠀⠀⠐⠀⠀⠙⠀⠀⠀⠑⠠⠀⠂⠀⠀⠀⠀⠀⠀⠀⠀⠛⠟⠋⠙⠿⠛⠁⠀⠀⠀⠀⠀⠀⠀⠀⡀⠔⠁⠀⡀⠃⠀⠈",
];

/** 42 columns by 16 lines. Wings are columns 0..14 and 28..41, the skull is 15..27. */
export const COMPACT_SKULL: readonly string[] = [
  "⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣀⡐⣦⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⡴⢂⡀",
  "⠀⠀⠀⠀⠀⠀⠀⠀⣀⠩⡿⣌⢛⠬⡃⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸⠱⠫⣝⢯⠍⣀",
  "⠀⠀⠀⠀⢀⡴⡞⢻⡥⣟⠳⢨⡃⠊⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠁⢹⠄⠻⢯⣍⡟⢷⣤⡀",
  "⠀⠀⠀⡔⢫⢖⡜⣋⠶⣌⡛⣴⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⣖⢻⠱⢎⣹⢦⡲⡝⢢⡀",
  "⠀⠀⡽⣊⢛⣯⡼⡽⣺⣤⢙⡧⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣺⠌⣖⣛⢮⣣⡽⣹⡱⢭",
  "⠀⢘⣰⣧⠛⣜⣳⠙⣦⡑⡎⡜⢆⡀⠀⠀⠀⠀⡀⣀⣀⣄⣀⠀⠀⠀⠀⠀⢀⡰⢃⢧⢌⡝⢦⢳⢧⢳⣼⣃⠃",
  "⢀⡇⣾⡼⡝⣦⡵⣻⡜⡵⢳⡙⡌⠲⠦⣀⢒⣵⣾⣿⣿⣿⣿⣿⣮⡐⢄⠲⢣⢱⢫⡜⣮⡹⣶⢩⢦⢻⣖⣯⢸⡀",
  "⢸⡇⢱⢫⡟⣜⡗⣯⢞⡹⢇⢛⡬⣱⢸⢡⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⡎⡇⣦⢣⠛⡼⣡⢷⣫⢯⡿⣍⠶⣍⢸⡇",
  "⢹⢆⠹⢧⢫⣃⢧⢣⣻⢳⢬⡛⢖⣡⠏⠰⣹⣿⣿⠿⡿⢿⣿⣿⣿⢣⠄⢹⣄⡳⢛⡥⡞⡷⡸⣜⣣⡟⡞⠧⣘⡏",
  "⠸⣬⡃⢏⢿⢹⢎⡿⢸⡸⢧⡝⢾⡹⡎⠰⠟⠿⠿⢿⣮⢶⡿⠿⠟⠛⠆⢸⢷⡹⣣⢞⡵⡃⣿⠱⢫⢝⡎⡱⢭⡇",
  "⠘⣦⠙⣾⡈⣧⣚⠎⡧⣱⡳⠘⠎⠑⢣⡀⠀⠀⠀⠀⢠⡄⠀⠀⠀⠀⢠⠙⠈⢇⠳⢭⢖⣹⢲⢯⢋⡼⢸⡇⣽",
  "⠀⠸⡁⢾⢑⡇⣻⠈⣷⢡⠑⠀⠀⠀⠀⣵⣤⣀⣤⡴⠉⠉⣦⣀⣄⣤⣷⠀⠀⠀⠀⠊⡜⡼⢸⠆⣫⣜⠇⡗⡎",
  "⠀⠀⢳⠸⡄⢧⠘⣇⠸⡄⠂⠀⠀⠀⠀⠀⠉⠁⢌⢣⣀⢀⡜⡡⠈⠁⠀⠀⠀⠀⠀⠜⢠⠃⡏⢰⠃⡼⠸⡉",
  "⠀⠀⠀⢣⠱⠈⢇⠘⡄⠐⠄⠀⠀⠀⠀⠀⠀⡽⠈⠽⣙⣻⠭⠁⢎⠁⠀⠀⠀⠀⠀⠠⠁⡜⢠⠋⡸⢁⠃⠁",
  "⠀⠀⠀⠀⠀⢃⠈⢆⠘⢢⡈⠀⠀⠀⠀⠀⠀⠙⡲⣄⣢⣔⣂⡖⠋⠀⠀⠀⠀⠀⠀⣁⠞⢀⠃⡰⠁",
  "⠀⠀⠀⠀⠀⠀⠀⠈⠂⠀⠉⠠⠀⠀⠀⠀⠀⠀⠈⠛⠋⠙⠛⠁⠀⠀⠀⠀⠀⢀⠐⠁⠀⠁",
];

export const HERO_SPLIT: [number, number] = [21, 40];
export const COMPACT_SPLIT: [number, number] = [15, 28];

/** R14.9: the 60-column art needs at least 64 terminal columns. */
export const HERO_MIN_COLUMNS = 64;

const WING = "\x1b[38;2;139;115;155m"; // Spectral violet
const BONE = "\x1b[38;2;241;239;234m"; // Pale bone (#F1EFEA)
const EMERALD = "\x1b[38;2;16;185;129m"; // Ectoplasmic emerald (#10B981)
const CRIMSON = "\x1b[38;2;225;29;72m"; // Surgical crimson (#E11D48)
const BRASS = "\x1b[38;2;168;143;101m"; // Antique brass
const RESET = "\x1b[0m";

export const TITLE = "NECRONOMICON";
export const STRAPLINE = "THE STUCK LIST · ZERO SELF-AUTHORED JUDGES · REKOR-SIGNED";

export function colorizeSkull(
  lines: readonly string[],
  split: [number, number],
  useColor: boolean,
): string {
  if (!useColor) return lines.join("\n");
  const [l, r] = split;
  return lines
    .map(
      (line) =>
        `${WING}${line.slice(0, l)}${BONE}${line.slice(l, r)}${WING}${line.slice(r)}${RESET}`,
    )
    .join("\n");
}

export interface BannerEnv {
  isTTY: boolean;
  json: boolean;
  noBanner: boolean;
  env: Readonly<Record<string, string | undefined>>;
}

/** R14.1: banner only on an interactive terminal, never for --json, --no-banner, CI or NO_COLOR. */
export function bannerEnabled(e: BannerEnv): boolean {
  if (!e.isTTY || e.json || e.noBanner) return false;
  const set = (name: string): boolean => (e.env[name] ?? "") !== "";
  return !set("CI") && !set("NO_COLOR");
}

/** Reads the CLI version from its own package.json at run time, never a literal. */
export function readCliVersion(): string {
  const raw: unknown = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  const version =
    typeof raw === "object" && raw !== null && "version" in raw ? raw.version : undefined;
  return typeof version === "string" ? version : "unknown";
}

/** Spaces that centre `text` in `width` columns. */
function leftPad(text: string, width: number): string {
  return " ".repeat(Math.max(0, Math.floor((width - [...text].length) / 2)));
}

export interface RenderOptions {
  columns: number;
  version: string;
  useColor: boolean;
}

/** Skull, title with version, and the strapline (split in two on the compact width). */
export function renderBanner(o: RenderOptions): string {
  const hero = o.columns >= HERO_MIN_COLUMNS;
  const width = hero ? 60 : 42;
  const skull = colorizeSkull(
    hero ? HERO_SKULL : COMPACT_SKULL,
    hero ? HERO_SPLIT : COMPACT_SPLIT,
    o.useColor,
  );
  const paint = (code: string, text: string): string =>
    o.useColor ? `${code}${text}${RESET}` : text;
  const titleText = `${TITLE} ${o.version}`;
  const titlePad = leftPad(titleText, width);
  const title = `${titlePad}${paint(EMERALD, TITLE)} ${paint(BRASS, o.version)}`;
  const parts = STRAPLINE.split(" · ");
  const strapLines = hero
    ? [STRAPLINE]
    : [parts.slice(0, 1).join(" · "), parts.slice(1).join(" · ")];
  const strap = strapLines.map((s) => {
    const pad = leftPad(s, width);
    const body = s
      .split(" · ")
      .map((p) => paint(CRIMSON, p))
      .join(paint(BONE, " · "));
    return `${pad}${body}`;
  });
  return [skull, "", title, ...strap].join("\n");
}
