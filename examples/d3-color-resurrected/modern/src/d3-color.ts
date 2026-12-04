// Clean-room rewrite of d3-color@1.4.1. The CSS colour parser is a hand-written linear scanner
// instead of backtracking regular expressions (GHSA-36jr-mh4h-2g58); everything else follows the
// legacy semantics, including loose coercion of channel values.

const DARKER = 0.7;
const BRIGHTER = 1 / DARKER;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/** Unary plus, which the legacy code uses to coerce channels (throws TypeError on bigint/symbol). */
function toNumber(value: unknown): number {
  if (typeof value === "bigint") throw new TypeError("Cannot convert a BigInt value to a number");
  return Number(value);
}

// ---------------------------------------------------------------------------------------------
// Colour classes
// ---------------------------------------------------------------------------------------------

export abstract class Color {
  abstract rgb(): Rgb;

  copy(channels?: unknown): this {
    const Ctor = this.constructor as new () => this;
    return Object.assign(new Ctor(), this, channels);
  }

  displayable(): boolean {
    return this.rgb().displayable();
  }

  hex(): string {
    return this.rgb().formatHex();
  }

  formatHex(): string {
    return this.rgb().formatHex();
  }

  formatHsl(): string {
    return hslConvert(this).formatHsl();
  }

  formatRgb(): string {
    return this.rgb().formatRgb();
  }

  toString(): string {
    return this.rgb().formatRgb();
  }
}

function scaleBrightness(k: unknown, base: number): number {
  return k == null ? base : Math.pow(base, toNumber(k));
}

export class Rgb extends Color {
  r: number;
  g: number;
  b: number;
  opacity: number;

  constructor(r?: unknown, g?: unknown, b?: unknown, opacity?: unknown) {
    super();
    this.r = toNumber(r);
    this.g = toNumber(g);
    this.b = toNumber(b);
    this.opacity = toNumber(opacity);
  }

  brighter(k?: unknown): Rgb {
    const f = scaleBrightness(k, BRIGHTER);
    return new Rgb(this.r * f, this.g * f, this.b * f, this.opacity);
  }

  darker(k?: unknown): Rgb {
    const f = scaleBrightness(k, DARKER);
    return new Rgb(this.r * f, this.g * f, this.b * f, this.opacity);
  }

  rgb(): Rgb {
    return this;
  }

  override displayable(): boolean {
    return (
      -0.5 <= this.r &&
      this.r < 255.5 &&
      -0.5 <= this.g &&
      this.g < 255.5 &&
      -0.5 <= this.b &&
      this.b < 255.5 &&
      0 <= this.opacity &&
      this.opacity <= 1
    );
  }

  override hex(): string {
    return rgbFormatHex(this);
  }

  override formatHex(): string {
    return rgbFormatHex(this);
  }

  override formatRgb(): string {
    return rgbFormatRgb(this);
  }

  override toString(): string {
    return rgbFormatRgb(this);
  }
}

function rgbFormatHex(c: Rgb): string {
  return "#" + hex(c.r) + hex(c.g) + hex(c.b);
}

function rgbFormatRgb(c: Rgb): string {
  let a = c.opacity;
  a = isNaN(a) ? 1 : Math.max(0, Math.min(1, a));
  return (
    (a === 1 ? "rgb(" : "rgba(") +
    Math.max(0, Math.min(255, Math.round(c.r) || 0)) +
    ", " +
    Math.max(0, Math.min(255, Math.round(c.g) || 0)) +
    ", " +
    Math.max(0, Math.min(255, Math.round(c.b) || 0)) +
    (a === 1 ? ")" : ", " + a + ")")
  );
}

function hex(value: number): string {
  const v = Math.max(0, Math.min(255, Math.round(value) || 0));
  return (v < 16 ? "0" : "") + v.toString(16);
}

export class Hsl extends Color {
  h: number;
  s: number;
  l: number;
  opacity: number;

  constructor(h?: unknown, s?: unknown, l?: unknown, opacity?: unknown) {
    super();
    this.h = toNumber(h);
    this.s = toNumber(s);
    this.l = toNumber(l);
    this.opacity = toNumber(opacity);
  }

  brighter(k?: unknown): Hsl {
    const f = scaleBrightness(k, BRIGHTER);
    return new Hsl(this.h, this.s, this.l * f, this.opacity);
  }

  darker(k?: unknown): Hsl {
    const f = scaleBrightness(k, DARKER);
    return new Hsl(this.h, this.s, this.l * f, this.opacity);
  }

  rgb(): Rgb {
    const h = (this.h % 360) + Number(this.h < 0) * 360;
    const s = isNaN(h) || isNaN(this.s) ? 0 : this.s;
    const l = this.l;
    const m2 = l + (l < 0.5 ? l : 1 - l) * s;
    const m1 = 2 * l - m2;
    return new Rgb(
      hsl2rgb(h >= 240 ? h - 240 : h + 120, m1, m2),
      hsl2rgb(h, m1, m2),
      hsl2rgb(h < 120 ? h + 240 : h - 120, m1, m2),
      this.opacity,
    );
  }

  override displayable(): boolean {
    return (
      ((0 <= this.s && this.s <= 1) || isNaN(this.s)) &&
      0 <= this.l &&
      this.l <= 1 &&
      0 <= this.opacity &&
      this.opacity <= 1
    );
  }

  override formatHsl(): string {
    let a = this.opacity;
    a = isNaN(a) ? 1 : Math.max(0, Math.min(1, a));
    return (
      (a === 1 ? "hsl(" : "hsla(") +
      (this.h || 0) +
      ", " +
      (this.s || 0) * 100 +
      "%, " +
      (this.l || 0) * 100 +
      "%" +
      (a === 1 ? ")" : ", " + a + ")")
    );
  }
}

/** From FvD 13.37, CSS Color Module Level 3. */
function hsl2rgb(h: number, m1: number, m2: number): number {
  return (
    (h < 60
      ? m1 + ((m2 - m1) * h) / 60
      : h < 180
        ? m2
        : h < 240
          ? m1 + ((m2 - m1) * (240 - h)) / 60
          : m1) * 255
  );
}

// https://observablehq.com/@mbostock/lab-and-rgb
const K = 18;
const XN = 0.96422;
const YN = 1;
const ZN = 0.82521;
const T0 = 4 / 29;
const T1 = 6 / 29;
const T2 = 3 * T1 * T1;
const T3 = T1 * T1 * T1;

export class Lab extends Color {
  l: number;
  a: number;
  b: number;
  opacity: number;

  constructor(l?: unknown, a?: unknown, b?: unknown, opacity?: unknown) {
    super();
    this.l = toNumber(l);
    this.a = toNumber(a);
    this.b = toNumber(b);
    this.opacity = toNumber(opacity);
  }

  brighter(k?: unknown): Lab {
    return new Lab(this.l + K * toNumber(k == null ? 1 : k), this.a, this.b, this.opacity);
  }

  darker(k?: unknown): Lab {
    return new Lab(this.l - K * toNumber(k == null ? 1 : k), this.a, this.b, this.opacity);
  }

  rgb(): Rgb {
    let y = (this.l + 16) / 116;
    let x = isNaN(this.a) ? y : y + this.a / 500;
    let z = isNaN(this.b) ? y : y - this.b / 200;
    x = XN * lab2xyz(x);
    y = YN * lab2xyz(y);
    z = ZN * lab2xyz(z);
    return new Rgb(
      lrgb2rgb(3.1338561 * x - 1.6168667 * y - 0.4906146 * z),
      lrgb2rgb(-0.9787684 * x + 1.9161415 * y + 0.033454 * z),
      lrgb2rgb(0.0719453 * x - 0.2289914 * y + 1.4052427 * z),
      this.opacity,
    );
  }
}

function xyz2lab(t: number): number {
  return t > T3 ? Math.pow(t, 1 / 3) : t / T2 + T0;
}

function lab2xyz(t: number): number {
  return t > T1 ? t * t * t : T2 * (t - T0);
}

function lrgb2rgb(x: number): number {
  return 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);
}

function rgb2lrgb(x: number): number {
  return (x /= 255) <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

export class Hcl extends Color {
  h: number;
  c: number;
  l: number;
  opacity: number;

  constructor(h?: unknown, c?: unknown, l?: unknown, opacity?: unknown) {
    super();
    this.h = toNumber(h);
    this.c = toNumber(c);
    this.l = toNumber(l);
    this.opacity = toNumber(opacity);
  }

  brighter(k?: unknown): Hcl {
    return new Hcl(this.h, this.c, this.l + K * toNumber(k == null ? 1 : k), this.opacity);
  }

  darker(k?: unknown): Hcl {
    return new Hcl(this.h, this.c, this.l - K * toNumber(k == null ? 1 : k), this.opacity);
  }

  rgb(): Rgb {
    return hcl2lab(this).rgb();
  }
}

function hcl2lab(o: Hcl): Lab {
  if (isNaN(o.h)) return new Lab(o.l, 0, 0, o.opacity);
  const h = o.h * DEG_TO_RAD;
  return new Lab(o.l, Math.cos(h) * o.c, Math.sin(h) * o.c, o.opacity);
}

const CH_A = -0.14861;
const CH_B = +1.78277;
const CH_C = -0.29227;
const CH_D = -0.90649;
const CH_E = +1.97294;
const CH_ED = CH_E * CH_D;
const CH_EB = CH_E * CH_B;
const CH_BC_DA = CH_B * CH_C - CH_D * CH_A;

export class Cubehelix extends Color {
  h: number;
  s: number;
  l: number;
  opacity: number;

  constructor(h?: unknown, s?: unknown, l?: unknown, opacity?: unknown) {
    super();
    this.h = toNumber(h);
    this.s = toNumber(s);
    this.l = toNumber(l);
    this.opacity = toNumber(opacity);
  }

  brighter(k?: unknown): Cubehelix {
    const f = scaleBrightness(k, BRIGHTER);
    return new Cubehelix(this.h, this.s, this.l * f, this.opacity);
  }

  darker(k?: unknown): Cubehelix {
    const f = scaleBrightness(k, DARKER);
    return new Cubehelix(this.h, this.s, this.l * f, this.opacity);
  }

  rgb(): Rgb {
    const h = isNaN(this.h) ? 0 : (this.h + 120) * DEG_TO_RAD;
    const l = +this.l;
    const a = isNaN(this.s) ? 0 : this.s * l * (1 - l);
    const cosh = Math.cos(h);
    const sinh = Math.sin(h);
    return new Rgb(
      255 * (l + a * (CH_A * cosh + CH_B * sinh)),
      255 * (l + a * (CH_C * cosh + CH_D * sinh)),
      255 * (l + a * (CH_E * cosh)),
      this.opacity,
    );
  }
}

// ---------------------------------------------------------------------------------------------
// Conversions
// ---------------------------------------------------------------------------------------------

function rgbConvert(input: unknown): Rgb {
  const o = input instanceof Color ? input : color(input);
  if (!o) return new Rgb();
  const c = o.rgb();
  return new Rgb(c.r, c.g, c.b, c.opacity);
}

function hslConvert(input: unknown): Hsl {
  if (input instanceof Hsl) return new Hsl(input.h, input.s, input.l, input.opacity);
  const o = input instanceof Color ? input : color(input);
  if (!o) return new Hsl();
  if (o instanceof Hsl) return o;
  const c = o.rgb();
  const r = c.r / 255;
  const g = c.g / 255;
  const b = c.b / 255;
  const min = Math.min(r, g, b);
  const max = Math.max(r, g, b);
  let h = NaN;
  let s = max - min;
  const l = (max + min) / 2;
  if (s) {
    if (r === max) h = (g - b) / s + Number(g < b) * 6;
    else if (g === max) h = (b - r) / s + 2;
    else h = (r - g) / s + 4;
    s /= l < 0.5 ? max + min : 2 - max - min;
    h *= 60;
  } else {
    s = l > 0 && l < 1 ? 0 : h;
  }
  return new Hsl(h, s, l, c.opacity);
}

function labConvert(input: unknown): Lab {
  if (input instanceof Lab) return new Lab(input.l, input.a, input.b, input.opacity);
  if (input instanceof Hcl) return hcl2lab(input);
  const o = input instanceof Rgb ? input : rgbConvert(input);
  const r = rgb2lrgb(o.r);
  const g = rgb2lrgb(o.g);
  const b = rgb2lrgb(o.b);
  const y = xyz2lab((0.2225045 * r + 0.7168786 * g + 0.0606169 * b) / YN);
  let x: number;
  let z: number;
  if (r === g && g === b) {
    x = z = y;
  } else {
    x = xyz2lab((0.4360747 * r + 0.3850649 * g + 0.1430804 * b) / XN);
    z = xyz2lab((0.0139322 * r + 0.0971045 * g + 0.7141733 * b) / ZN);
  }
  return new Lab(116 * y - 16, 500 * (x - y), 200 * (y - z), o.opacity);
}

function hclConvert(input: unknown): Hcl {
  if (input instanceof Hcl) return new Hcl(input.h, input.c, input.l, input.opacity);
  const o = input instanceof Lab ? input : labConvert(input);
  if (o.a === 0 && o.b === 0) {
    return new Hcl(NaN, 0 < o.l && o.l < 100 ? 0 : NaN, o.l, o.opacity);
  }
  const h = Math.atan2(o.b, o.a) * RAD_TO_DEG;
  return new Hcl(h < 0 ? h + 360 : h, Math.sqrt(o.a * o.a + o.b * o.b), o.l, o.opacity);
}

function cubehelixConvert(input: unknown): Cubehelix {
  if (input instanceof Cubehelix) {
    return new Cubehelix(input.h, input.s, input.l, input.opacity);
  }
  const o = input instanceof Rgb ? input : rgbConvert(input);
  const r = o.r / 255;
  const g = o.g / 255;
  const b = o.b / 255;
  const l = (CH_BC_DA * b + CH_ED * r - CH_EB * g) / (CH_BC_DA + CH_ED - CH_EB);
  const bl = b - l;
  const k = (CH_E * (g - l) - CH_C * bl) / CH_D;
  const s = Math.sqrt(k * k + bl * bl) / (CH_E * l * (1 - l)); // NaN if l=0 or l=1
  const h = s ? Math.atan2(k, bl) * RAD_TO_DEG - 120 : NaN;
  return new Cubehelix(h < 0 ? h + 360 : h, s, l, o.opacity);
}

// ---------------------------------------------------------------------------------------------
// Parser (linear time)
// ---------------------------------------------------------------------------------------------

const NAMED: Readonly<Record<string, number>> = {
  aliceblue: 0xf0f8ff,
  antiquewhite: 0xfaebd7,
  aqua: 0x00ffff,
  aquamarine: 0x7fffd4,
  azure: 0xf0ffff,
  beige: 0xf5f5dc,
  bisque: 0xffe4c4,
  black: 0x000000,
  blanchedalmond: 0xffebcd,
  blue: 0x0000ff,
  blueviolet: 0x8a2be2,
  brown: 0xa52a2a,
  burlywood: 0xdeb887,
  cadetblue: 0x5f9ea0,
  chartreuse: 0x7fff00,
  chocolate: 0xd2691e,
  coral: 0xff7f50,
  cornflowerblue: 0x6495ed,
  cornsilk: 0xfff8dc,
  crimson: 0xdc143c,
  cyan: 0x00ffff,
  darkblue: 0x00008b,
  darkcyan: 0x008b8b,
  darkgoldenrod: 0xb8860b,
  darkgray: 0xa9a9a9,
  darkgreen: 0x006400,
  darkgrey: 0xa9a9a9,
  darkkhaki: 0xbdb76b,
  darkmagenta: 0x8b008b,
  darkolivegreen: 0x556b2f,
  darkorange: 0xff8c00,
  darkorchid: 0x9932cc,
  darkred: 0x8b0000,
  darksalmon: 0xe9967a,
  darkseagreen: 0x8fbc8f,
  darkslateblue: 0x483d8b,
  darkslategray: 0x2f4f4f,
  darkslategrey: 0x2f4f4f,
  darkturquoise: 0x00ced1,
  darkviolet: 0x9400d3,
  deeppink: 0xff1493,
  deepskyblue: 0x00bfff,
  dimgray: 0x696969,
  dimgrey: 0x696969,
  dodgerblue: 0x1e90ff,
  firebrick: 0xb22222,
  floralwhite: 0xfffaf0,
  forestgreen: 0x228b22,
  fuchsia: 0xff00ff,
  gainsboro: 0xdcdcdc,
  ghostwhite: 0xf8f8ff,
  gold: 0xffd700,
  goldenrod: 0xdaa520,
  gray: 0x808080,
  green: 0x008000,
  greenyellow: 0xadff2f,
  grey: 0x808080,
  honeydew: 0xf0fff0,
  hotpink: 0xff69b4,
  indianred: 0xcd5c5c,
  indigo: 0x4b0082,
  ivory: 0xfffff0,
  khaki: 0xf0e68c,
  lavender: 0xe6e6fa,
  lavenderblush: 0xfff0f5,
  lawngreen: 0x7cfc00,
  lemonchiffon: 0xfffacd,
  lightblue: 0xadd8e6,
  lightcoral: 0xf08080,
  lightcyan: 0xe0ffff,
  lightgoldenrodyellow: 0xfafad2,
  lightgray: 0xd3d3d3,
  lightgreen: 0x90ee90,
  lightgrey: 0xd3d3d3,
  lightpink: 0xffb6c1,
  lightsalmon: 0xffa07a,
  lightseagreen: 0x20b2aa,
  lightskyblue: 0x87cefa,
  lightslategray: 0x778899,
  lightslategrey: 0x778899,
  lightsteelblue: 0xb0c4de,
  lightyellow: 0xffffe0,
  lime: 0x00ff00,
  limegreen: 0x32cd32,
  linen: 0xfaf0e6,
  magenta: 0xff00ff,
  maroon: 0x800000,
  mediumaquamarine: 0x66cdaa,
  mediumblue: 0x0000cd,
  mediumorchid: 0xba55d3,
  mediumpurple: 0x9370db,
  mediumseagreen: 0x3cb371,
  mediumslateblue: 0x7b68ee,
  mediumspringgreen: 0x00fa9a,
  mediumturquoise: 0x48d1cc,
  mediumvioletred: 0xc71585,
  midnightblue: 0x191970,
  mintcream: 0xf5fffa,
  mistyrose: 0xffe4e1,
  moccasin: 0xffe4b5,
  navajowhite: 0xffdead,
  navy: 0x000080,
  oldlace: 0xfdf5e6,
  olive: 0x808000,
  olivedrab: 0x6b8e23,
  orange: 0xffa500,
  orangered: 0xff4500,
  orchid: 0xda70d6,
  palegoldenrod: 0xeee8aa,
  palegreen: 0x98fb98,
  paleturquoise: 0xafeeee,
  palevioletred: 0xdb7093,
  papayawhip: 0xffefd5,
  peachpuff: 0xffdab9,
  peru: 0xcd853f,
  pink: 0xffc0cb,
  plum: 0xdda0dd,
  powderblue: 0xb0e0e6,
  purple: 0x800080,
  rebeccapurple: 0x663399,
  red: 0xff0000,
  rosybrown: 0xbc8f8f,
  royalblue: 0x4169e1,
  saddlebrown: 0x8b4513,
  salmon: 0xfa8072,
  sandybrown: 0xf4a460,
  seagreen: 0x2e8b57,
  seashell: 0xfff5ee,
  sienna: 0xa0522d,
  silver: 0xc0c0c0,
  skyblue: 0x87ceeb,
  slateblue: 0x6a5acd,
  slategray: 0x708090,
  slategrey: 0x708090,
  snow: 0xfffafa,
  springgreen: 0x00ff7f,
  steelblue: 0x4682b4,
  tan: 0xd2b48c,
  teal: 0x008080,
  thistle: 0xd8bfd8,
  tomato: 0xff6347,
  turquoise: 0x40e0d0,
  violet: 0xee82ee,
  wheat: 0xf5deb3,
  white: 0xffffff,
  whitesmoke: 0xf5f5f5,
  yellow: 0xffff00,
  yellowgreen: 0x9acd32,
};

const HEX_PATTERN = /^#([0-9a-f]{3,8})$/;

function isAsciiDigit(code: number): boolean {
  return code >= 48 && code <= 57;
}

function skipDigits(s: string, from: number): number {
  let i = from;
  while (i < s.length && isAsciiDigit(s.charCodeAt(i))) i++;
  return i;
}

function skipSign(s: string, from: number): number {
  const c = s.charCodeAt(from);
  return c === 43 || c === 45 ? from + 1 : from;
}

/** Matches [+-]?\d+ exactly. */
function isInteger(s: string): boolean {
  const start = skipSign(s, 0);
  const end = skipDigits(s, start);
  return end > start && end === s.length;
}

/** Matches [+-]?\d*\.?\d+(?:[eE][+-]?\d+)? exactly. */
function isNumber(s: string): boolean {
  let i = skipSign(s, 0);
  const intEnd = skipDigits(s, i);
  if (s.charCodeAt(intEnd) === 46) {
    const fracEnd = skipDigits(s, intEnd + 1);
    if (fracEnd === intEnd + 1) return false;
    i = fracEnd;
  } else {
    if (intEnd === i) return false;
    i = intEnd;
  }
  if (i === s.length) return true;
  const e = s.charCodeAt(i);
  if (e !== 101 && e !== 69) return false;
  const expStart = skipSign(s, i + 1);
  const expEnd = skipDigits(s, expStart);
  return expEnd > expStart && expEnd === s.length;
}

function isPercent(s: string): boolean {
  return s.endsWith("%") && isNumber(s.slice(0, -1));
}

type ArgKind = "i" | "n" | "p";

const ARG_CHECKS: Readonly<Record<ArgKind, (s: string) => boolean>> = {
  i: isInteger,
  n: isNumber,
  p: isPercent,
};

/** Splits "name(a, b, c)" into trimmed argument texts when each fits its kind, else null. */
function functionArguments(text: string, prefix: string, kinds: readonly ArgKind[]): string[] | null {
  if (!text.startsWith(prefix) || !text.endsWith(")") || text.length < prefix.length + 1) {
    return null;
  }
  const parts = text.slice(prefix.length, -1).split(",");
  if (parts.length !== kinds.length) return null;
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = (parts[i] ?? "").trim();
    const kind = kinds[i];
    if (kind === undefined || !ARG_CHECKS[kind](part)) return null;
    out.push(part);
  }
  return out;
}

function percentValue(s: string): number {
  return Number(s.slice(0, -1));
}

function rgbn(n: number): Rgb {
  return new Rgb((n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff, 1);
}

function rgba(r: number, g: number, b: number, a: number): Rgb {
  if (a <= 0) r = g = b = NaN;
  return new Rgb(r, g, b, a);
}

function hsla(h: number, s: number, l: number, a: number): Hsl {
  if (a <= 0) h = s = l = NaN;
  else if (l <= 0 || l >= 1) h = s = NaN;
  else if (s <= 0) h = NaN;
  return new Hsl(h, s, l, a);
}

function parseHex(digits: string): Rgb | null {
  const l = digits.length;
  const m = parseInt(digits, 16);
  return l === 6
    ? rgbn(m)
    : l === 3
      ? new Rgb(((m >> 8) & 0xf) | ((m >> 4) & 0xf0), ((m >> 4) & 0xf) | (m & 0xf0), ((m & 0xf) << 4) | (m & 0xf), 1)
      : l === 8
        ? rgba((m >> 24) & 0xff, (m >> 16) & 0xff, (m >> 8) & 0xff, (m & 0xff) / 0xff)
        : l === 4
          ? rgba(
              ((m >> 12) & 0xf) | ((m >> 8) & 0xf0),
              ((m >> 8) & 0xf) | ((m >> 4) & 0xf0),
              ((m >> 4) & 0xf) | (m & 0xf0),
              (((m & 0xf) << 4) | (m & 0xf)) / 0xff,
            )
          : null;
}

function parseFunction(text: string): Rgb | Hsl | null {
  let m: string[] | null;
  if ((m = functionArguments(text, "rgb(", ["i", "i", "i"]))) {
    return new Rgb(m[0], m[1], m[2], 1);
  }
  if ((m = functionArguments(text, "rgb(", ["p", "p", "p"]))) {
    return new Rgb(
      (percentValue(m[0] ?? "") * 255) / 100,
      (percentValue(m[1] ?? "") * 255) / 100,
      (percentValue(m[2] ?? "") * 255) / 100,
      1,
    );
  }
  if ((m = functionArguments(text, "rgba(", ["i", "i", "i", "n"]))) {
    return rgba(Number(m[0]), Number(m[1]), Number(m[2]), Number(m[3]));
  }
  if ((m = functionArguments(text, "rgba(", ["p", "p", "p", "n"]))) {
    return rgba(
      (percentValue(m[0] ?? "") * 255) / 100,
      (percentValue(m[1] ?? "") * 255) / 100,
      (percentValue(m[2] ?? "") * 255) / 100,
      Number(m[3]),
    );
  }
  if ((m = functionArguments(text, "hsl(", ["n", "p", "p"]))) {
    return hsla(Number(m[0]), percentValue(m[1] ?? "") / 100, percentValue(m[2] ?? "") / 100, 1);
  }
  if ((m = functionArguments(text, "hsla(", ["n", "p", "p", "n"]))) {
    return hsla(
      Number(m[0]),
      percentValue(m[1] ?? "") / 100,
      percentValue(m[2] ?? "") / 100,
      Number(m[3]),
    );
  }
  return null;
}

export function color(format?: unknown): Rgb | Hsl | null {
  const text = ((format as string) + "").trim().toLowerCase();
  const hexMatch = HEX_PATTERN.exec(text);
  if (hexMatch) return parseHex(hexMatch[1] ?? "");
  const fn = parseFunction(text);
  if (fn) return fn;
  if (Object.prototype.hasOwnProperty.call(NAMED, text)) return rgbn(NAMED[text] ?? 0);
  return text === "transparent" ? new Rgb(NaN, NaN, NaN, 0) : null;
}

// ---------------------------------------------------------------------------------------------
// Public factories
// ---------------------------------------------------------------------------------------------

/* The factories read `arguments.length` because one-argument calls convert while longer calls
   construct; a rest parameter would change `Function.length` of the public API. */
/* eslint-disable prefer-rest-params */

export function rgb(r?: unknown, g?: unknown, b?: unknown, opacity?: unknown): Rgb {
  return arguments.length === 1 ? rgbConvert(r) : new Rgb(r, g, b, opacity == null ? 1 : opacity);
}

export function hsl(h?: unknown, s?: unknown, l?: unknown, opacity?: unknown): Hsl {
  return arguments.length === 1 ? hslConvert(h) : new Hsl(h, s, l, opacity == null ? 1 : opacity);
}

export function gray(l?: unknown, opacity?: unknown): Lab {
  return new Lab(l, 0, 0, opacity == null ? 1 : opacity);
}

export function lab(l?: unknown, a?: unknown, b?: unknown, opacity?: unknown): Lab {
  return arguments.length === 1 ? labConvert(l) : new Lab(l, a, b, opacity == null ? 1 : opacity);
}

export function lch(l?: unknown, c?: unknown, h?: unknown, opacity?: unknown): Hcl {
  return arguments.length === 1 ? hclConvert(l) : new Hcl(h, c, l, opacity == null ? 1 : opacity);
}

export function hcl(h?: unknown, c?: unknown, l?: unknown, opacity?: unknown): Hcl {
  return arguments.length === 1 ? hclConvert(h) : new Hcl(h, c, l, opacity == null ? 1 : opacity);
}

export function cubehelix(h?: unknown, s?: unknown, l?: unknown, opacity?: unknown): Cubehelix {
  return arguments.length === 1
    ? cubehelixConvert(h)
    : new Cubehelix(h, s, l, opacity == null ? 1 : opacity);
}

/* eslint-enable prefer-rest-params */

// Make `x instanceof rgb` (and friends) work like the legacy prototype-sharing factories.
rgb.prototype = Rgb.prototype;
hsl.prototype = Hsl.prototype;
lab.prototype = Lab.prototype;
lch.prototype = Hcl.prototype;
hcl.prototype = Hcl.prototype;
cubehelix.prototype = Cubehelix.prototype;
color.prototype = Color.prototype;

// ---------------------------------------------------------------------------------------------
// Differential entry point
// ---------------------------------------------------------------------------------------------

export interface Construct {
  fn: string;
  args: unknown[];
}

export interface Operation {
  method: string;
  args: unknown[];
}

export interface ColorInput {
  fn: string;
  args: unknown[];
  from?: Construct;
  ops: Operation[];
}

export type Snap =
  | { t: "null" }
  | { t: "prim"; v: unknown }
  | { t: "color"; kind: string; own: [string, unknown][] };

export interface ColorOutput {
  value: Snap;
  ops: Snap[];
}

type Factory = (...args: unknown[]) => unknown;

const FACTORIES: Readonly<Record<string, Factory>> = {
  color,
  rgb,
  hsl,
  lab,
  lch,
  hcl,
  gray,
  cubehelix,
};

function factory(name: string): Factory {
  const found = Object.prototype.hasOwnProperty.call(FACTORIES, name) ? FACTORIES[name] : undefined;
  if (!found) throw new RangeError("unknown factory");
  return found;
}

function kindOf(v: object): string {
  if (v instanceof Rgb) return "rgb";
  if (v instanceof Hsl) return "hsl";
  if (v instanceof Lab) return "lab";
  if (v instanceof Hcl) return "hcl";
  if (v instanceof Cubehelix) return "cubehelix";
  return "other";
}

function snap(v: unknown): Snap {
  if (v === null) return { t: "null" };
  if (typeof v !== "object") return { t: "prim", v };
  const record = v as Record<string, unknown>;
  return {
    t: "color",
    kind: kindOf(v),
    own: Object.keys(v)
      .sort()
      .map((k): [string, unknown] => [k, record[k]]),
  };
}

function applyOperation(value: unknown, op: Operation): unknown {
  const method = (value as Record<string, unknown>)[op.method];
  if (typeof method !== "function") throw new TypeError(`${op.method} is not a function`);
  return Reflect.apply(method, value, op.args) as unknown;
}

export function run(input: ColorInput): ColorOutput {
  const value = input.from
    ? factory(input.fn)(factory(input.from.fn)(...input.from.args))
    : factory(input.fn)(...input.args);
  return {
    value: snap(value),
    ops: input.ops.map((op) => snap(applyOperation(value, op))),
  };
}
