// Types of the drop-in package, matching the rewrite's exported functions.
export interface EncodeOptions {
  section?: string;
  whitespace?: boolean;
}
export declare function parse(str: string): Record<string, unknown>;
export declare function decode(str: string): Record<string, unknown>;
export declare function stringify(
  obj: Record<string, unknown>,
  options?: string | EncodeOptions,
): string;
export declare function encode(
  obj: Record<string, unknown>,
  options?: string | EncodeOptions,
): string;
export declare function safe(val: unknown): string;
export declare function unsafe(val: string | undefined): string;
