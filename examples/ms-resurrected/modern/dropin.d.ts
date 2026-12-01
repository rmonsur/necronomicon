// Types of the drop-in package: ms(string) parses, ms(number) formats.
declare function ms(value: string): number | undefined;
declare function ms(value: number, options?: { long?: boolean }): string;
export = ms;
