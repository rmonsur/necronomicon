declare function nthCheck(formula: string): (pos: number) => boolean;

declare namespace nthCheck {
  function parse(formula: string): [number, number];
  function compile(parsed: readonly number[]): (pos: number) => boolean;
}

export = nthCheck;
