import type { StuckRow } from "./types";

/**
 * Stand-in for `public/stuck-list.json` until the pre-registered census run produces it.
 * Values are the evidence register's M1 to M3 (docs/evidence-register.md, section 2),
 * measured locally on Node 22.11.0. Every row is labelled "local".
 */
export const FIXTURE_ROWS: StuckRow[] = [
  {
    id: "M1",
    package: "nth-check",
    legacy: "1.0.2",
    officialFix: "2.0.1",
    dependent: { name: "css-select", tag: "v2.1.0", tests: 155 },
    legacyPass: 155,
    officialPass: 135,
    officialFail: 20,
    firstError: "TypeError: getNCheck is not a function",
    weeklyDownloads: 5_720_000,
    verdict: "STUCK",
    necronomicon: { pass: 155, round: 4 },
    rerun: [
      "git clone --depth 1 --branch v2.1.0 https://github.com/fb55/css-select.git && cd css-select",
      "npm install --ignore-scripts",
      "npm install --no-save nth-check@1.0.2 && npx mocha --reporter dot   # 155 passing",
      "npm install --no-save nth-check@2.0.1 && npx mocha --reporter dot   # 135 passing, 20 failing",
    ].join("\n"),
    source: "local",
  },
  {
    id: "M2",
    package: "path-to-regexp",
    legacy: "0.1.7",
    officialFix: "0.1.13",
    dependent: { name: "express", tag: "4.19.2", tests: 1286 },
    legacyPass: 1286,
    officialPass: 1286,
    officialFail: 0,
    firstError: null,
    weeklyDownloads: 8_520_000,
    verdict: "USE OFFICIAL FIX",
    necronomicon: { pass: 1286, round: 4 },
    rerun: [
      "git clone --depth 1 --branch 4.19.2 https://github.com/expressjs/express.git && cd express",
      "npm install --ignore-scripts",
      "npm install --no-save path-to-regexp@0.1.13",
      "npx mocha --require test/support/env --reporter dot --check-leaks test/ test/acceptance/   # 1286 passing",
    ].join("\n"),
    source: "local",
  },
  {
    id: "M3",
    package: "word-wrap",
    legacy: "1.2.3",
    officialFix: "1.2.5",
    dependent: { name: "optionator", tag: "0.8.3", tests: 147 },
    legacyPass: 147,
    officialPass: 147,
    officialFail: 0,
    firstError: null,
    weeklyDownloads: 5_080_000,
    verdict: "USE OFFICIAL FIX",
    necronomicon: { pass: 147, round: 4 },
    rerun: [
      "git clone --depth 1 --branch 0.8.3 https://github.com/gkz/optionator.git && cd optionator",
      "npm install --ignore-scripts",
      "npm install --no-save word-wrap@1.2.5",
      "./node_modules/.bin/mocha --reporter dot --ui tdd --require livescript test/*.ls   # 147 passing",
    ].join("\n"),
    source: "local",
  },
];
