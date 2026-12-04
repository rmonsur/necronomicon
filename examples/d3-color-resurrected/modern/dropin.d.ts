// Types of the drop-in package, following the public d3-color API.
export interface ColorCommonInstance {
  displayable(): boolean;
  hex(): string;
  formatHex(): string;
  formatHsl(): string;
  formatRgb(): string;
  toString(): string;
  rgb(): RGBColor;
  copy(values?: unknown): this;
}

export interface Color extends ColorCommonInstance {
  opacity: number;
  brighter(k?: number): this;
  darker(k?: number): this;
}

export interface RGBColor extends Color {
  r: number;
  g: number;
  b: number;
}

export interface HSLColor extends Color {
  h: number;
  s: number;
  l: number;
}

export interface LabColor extends Color {
  l: number;
  a: number;
  b: number;
}

export interface HCLColor extends Color {
  h: number;
  c: number;
  l: number;
}

export interface CubehelixColor extends Color {
  h: number;
  s: number;
  l: number;
}

export function color(cssColorSpecifier: string): RGBColor | HSLColor | null;
export function color(colorObject: ColorCommonInstance): RGBColor | HSLColor;
export function rgb(r: number, g: number, b: number, opacity?: number): RGBColor;
export function rgb(cssColorSpecifier: string): RGBColor;
export function rgb(color: ColorCommonInstance): RGBColor;
export function hsl(h: number, s: number, l: number, opacity?: number): HSLColor;
export function hsl(cssColorSpecifier: string): HSLColor;
export function hsl(color: ColorCommonInstance): HSLColor;
export function lab(l: number, a: number, b: number, opacity?: number): LabColor;
export function lab(cssColorSpecifier: string): LabColor;
export function lab(color: ColorCommonInstance): LabColor;
export function gray(l: number, opacity?: number): LabColor;
export function hcl(h: number, c: number, l: number, opacity?: number): HCLColor;
export function hcl(cssColorSpecifier: string): HCLColor;
export function hcl(color: ColorCommonInstance): HCLColor;
export function lch(l: number, c: number, h: number, opacity?: number): HCLColor;
export function lch(cssColorSpecifier: string): HCLColor;
export function lch(color: ColorCommonInstance): HCLColor;
export function cubehelix(h: number, s: number, l: number, opacity?: number): CubehelixColor;
export function cubehelix(cssColorSpecifier: string): CubehelixColor;
export function cubehelix(color: ColorCommonInstance): CubehelixColor;
