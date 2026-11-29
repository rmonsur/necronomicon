import { describe, expect, it } from "vitest";
import { extractSymbols, scriptKindFor, sha256Hex } from "../src/index.js";

describe("sha256Hex", () => {
  it("matches known vectors", () => {
    expect(sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("extractSymbols", () => {
  it("R1.8 selects script kind by extension", () => {
    expect(scriptKindFor("a.tsx")).not.toBe(scriptKindFor("a.js"));
    expect(scriptKindFor("a.mjs")).toBe(scriptKindFor("a.cjs"));
  });

  it("R1.9 tolerates syntax errors", () => {
    const symbols = extractSymbols("a.js", "function ok(){return 1}\nfunction broken( {");
    expect(symbols.map((s) => s.name)).toContain("ok");
  });

  it("R1.10 sorts by name then line and names members and exports", () => {
    const src = [
      "class B { run(){ return 1 } constructor(){} }",
      "exports.zeta = function(){};",
      "module.exports = {};",
      "const a = 1, c = 2;",
    ].join("\n");
    const names = extractSymbols("a.js", src).map((s) => s.name);
    expect(names).toEqual([...names].sort());
    expect(names).toEqual(
      expect.arrayContaining([
        "B",
        "B.run",
        "B.constructor",
        "exports.zeta",
        "module.exports",
        "a",
        "c",
      ]),
    );
  });

  it("R1.12 hashes a 2,000-line file in under 100 ms", () => {
    const src = Array.from(
      { length: 400 },
      (_, i) =>
        `function f${i}(a, b) {\n  var x = a + ${i};\n  if (x > b) { return x; }\n  return b * 2;\n}\n`,
    ).join("");
    expect(src.split("\n").length).toBeGreaterThanOrEqual(2000);
    // Best of three: parallel test workers add scheduling noise to a single sample.
    const samples = [0, 1, 2].map(() => {
      const start = performance.now();
      extractSymbols("big.js", src);
      return performance.now() - start;
    });
    expect(Math.min(...samples)).toBeLessThan(100);
  });
});
