import { describe, expect, it } from "vitest";
import { isPackageName, parseTarget } from "../src/haunt/url.js";

describe("haunt URL validation (R14.11)", () => {
  it.each([
    ["https://github.com/fb55/css-select", "fb55", "css-select", undefined],
    ["https://github.com/fb55/css-select/", "fb55", "css-select", undefined],
    ["https://github.com/fb55/css-select.git", "fb55", "css-select", undefined],
    ["https://github.com/fb55/css-select/tree/v2.1.0", "fb55", "css-select", "v2.1.0"],
    ["https://github.com/expressjs/express/tree/4.19.2", "expressjs", "express", "4.19.2"],
    ["https://github.com/o/r/tree/release/1.x", "o", "r", "release/1.x"],
  ])("accepts %s", (input, owner, repo, ref) => {
    const r = parseTarget(input);
    expect(r.ok && [r.value.owner, r.value.repo, r.value.ref]).toEqual([owner, repo, ref]);
    expect(r.ok && r.value.cloneUrl).toBe(`https://github.com/${owner}/${repo}.git`);
  });

  it.each([
    "http://github.com/o/r",
    "git@github.com:o/r.git",
    "ssh://git@github.com/o/r",
    "file:///etc/passwd",
    "https://gitlab.com/o/r",
    "https://github.com.evil.example/o/r",
    "https://evil.example/github.com/o/r",
    "https://user:pw@github.com/o/r",
    "https://github.com:8443/o/r",
    "https://github.com/o",
    "https://github.com/o/r/issues/1",
    "https://github.com/o/r/blob/main/x",
    "https://github.com/o/r?x=1",
    "https://github.com/o/r#frag",
    "https://github.com/o/r/tree/",
    "https://github.com/o/r/tree/--upload-pack=evil",
    "https://github.com/o/r/tree/-x",
    "https://github.com/o/r/tree/a..b",
    "https://github.com/o/r/tree/a%2e%2eb",
    "https://github.com/o/r/tree/a;rm",
    "https://github.com/o/r/tree/a b",
    "https://github.com/o/r/tree/a$(id)",
    "https://github.com/o/r/tree/x.lock",
    "https://github.com/-o/r",
    "https://github.com/o/..",
    " https://github.com/o/r",
    "https://github.com/o/r\n",
    "",
    "not a url",
  ])("rejects %j before any process starts", (input) => {
    expect(parseTarget(input).ok).toBe(false);
  });

  it("validates --target as an npm package name", () => {
    expect(isPackageName("nth-check")).toBe(true);
    expect(isPackageName("@scope/pkg")).toBe(true);
    for (const bad of ["", "--flag", "a b", "a;b", "$(id)", "../x", "UPPER", "a/b"])
      expect(isPackageName(bad)).toBe(false);
  });
});
