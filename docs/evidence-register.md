# Evidence register

Every public number, date, name and link in README, ABOUT, `docs/devpost.md`, the viewer and the video must trace to a row here. If a claim has no row, cut it. To add a claim, add a row first: a URL, a commit, a Rekor `logIndex`, or a command anyone can rerun.

Source: `necronomicon-final-tasks.md` section 1 (Dec 3 2026), copied into the repo so agents in sandboxed workspaces can read it. Status column: **repo** means checked against this repository on Dec 3 by the final-push preparation. **external** means the row depends on npm, GitHub or Rekor and must be rechecked with the command shown before it is cited. **local** means measured once on a laptop and not yet reproduced in CI.

## 1. Results

| #   | Claim                                                                                                                                                                                                                                  | Evidence                                                           | Status                   |
| :-- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------- | :----------------------- |
| R1  | Round 1 (blind): 47 of 49 predictions held                                                                                                                                                                                             | `docs/tribunal-round-1.md`; `tribunal-log` branch                  | repo                     |
| R2  | Round 3 (blind and headless): 61 of 63 held. Pre-registration in Rekor 4219452524, 2026-12-02 18:17:42 UTC                                                                                                                             | `docs/tribunal-round-3.md`                                         | repo                     |
| R3  | Round 4 (repair, **not blind**): 63 of 63 held. Rekor 4226119886, 2026-12-03 06:41:36 UTC                                                                                                                                              | `docs/tribunal-round-4.md` lines 3 and 5                           | repo                     |
| R4  | VERIFIED by every applicable witness: `minimist@1.2.5`, `ini@1.3.5`, `nth-check@1.0.2`                                                                                                                                                 | round 4 matrix                                                     | repo                     |
| R5  | Predicted red, kept red: `path-to-regexp` W2 (regex text), `ms` W6 (types), `word-wrap` W2 (reverted indent default)                                                                                                                   | round 4 matrix                                                     | repo                     |
| R6  | Refused: `node-uuid@1.4.7` (impure: randomness and crypto), `semver@5.7.1` (main file reads `process.env`, never raised). `JSONSelect@0.4.0` has no external witness                                                                   | `tribunal/targets.json`, SUMMON output                             | repo                     |
| R7  | `css-select@2.1.0` checks function identity (`boolbase.falseFunc`). The rewrite returned its own `() => false`. 2,000 own trials missed it. Round 3: 153 of 155. Round 4: 155 of 155                                                   | `docs/tribunal-round-3.md`, `docs/tribunal-round-4.md` line 42     | repo                     |
| R8  | Round 4 fix, unattended, Kiro CLI 3.8.1 headless: adversary 15 s / 0.163 credits, raiser 55 s / 0.991 credits, **1.154 credits** together                                                                                              | `docs/raise/telemetry.json`                                        | repo (sum checked Dec 3) |
| R9  | Six headless Kiro CLI runs, 0.163 to 3.372 credits each, **10.489 credits in total** (say 10.49)                                                                                                                                       | `docs/raise/telemetry.json` (sum checked Dec 3)                    | repo                     |
| R10 | Strangers' tests: Express 4.19.2 (1,286), `send` 0.13.2 (126), `optionator` 0.8.3 (147), `css-select` 2.1.0 (155) = **1,714 tests**, plus `rc` 1.2.8's 3 test scripts                                                                  | round 4 W3 table                                                   | repo                     |
| R11 | `nth-check` PoC: 2,054 ms on legacy, 1.8 ms on the rewrite (round 4). Round 3: 2,172 ms and 2.2 ms. Browser timings differ                                                                                                             | `docs/tribunal-round-4.md` line 49                                 | repo                     |
| R12 | Round 1 PoCs: `path-to-regexp` legacy hung past 10 s; `ms` 587 ms in the control run                                                                                                                                                   | `docs/tribunal-round-1.md` line 33                                 | repo                     |
| R13 | Round 2 pre-registration: Rekor 4203945940, SHA-256 `80d4dc1f...160e`, 19:31:32 UTC                                                                                                                                                    | Rekor search                                                       | external                 |
| R14 | Kiro's autonomous agent works from a GitHub issue. Issue #1: `kiro-agent` replied in 13 s and pushed `a989bab`, no PR (an app permission change mid-run). Issue #3: `kiro-agent[bot]` opened PR #4 36 s after `/kiro`, closed unmerged | `docs/kiro-github-integration.md`; issues #1 and #3; PRs #2 and #4 | repo                     |
| R15 | Kiro CLI 3.8.1 isolation probe: agent-profile `deny` rules and `--trust-tools` did not isolate reads. Only `allow` with `exclude`, plus the sandbox, held                                                                              | `.kiro/specs/13-blind-round-3/requirements.md` probes 1 to 6       | repo                     |
| R17 | Stuck List census: pre-registration signed in Rekor 4243605708 (2026-12-04 04:07:48 UTC); CI run 47264220051 reproduced all 10 local rows                                                                                              | `.github/workflows/stuck-list.yml` run log; `tribunal-log:census/` | external                 |
| R16 | `.kiroignore` is committed at the repo root                                                                                                                                                                                            | commit `32095d0`                                                   | repo                     |

## 2. Measured Dec 3: dependents' own tests against the official fix

Node 22.11.0, macOS. These become Stuck List census rows only after the pre-registered CI run reproduces them (spec 15, task T1). Until then cite them as **local** with the rerun command.

| #   | Dependent's tests (at its release tag) | Legacy                        | Official or community fix                                                                          | Necronomicon (round 4)  | Verdict                             |
| :-- | :------------------------------------- | :---------------------------- | :------------------------------------------------------------------------------------------------- | :---------------------- | :---------------------------------- |
| M1  | `css-select@2.1.0` (155)               | `nth-check@1.0.2`: 155 pass   | `nth-check@2.0.1`: **135 pass, 20 fail** (`TypeError: getNCheck is not a function`). `2.1.1`: same | 155 pass (R7)           | **STUCK**                           |
| M2  | `express@4.19.2` (1,286)               | `path-to-regexp@0.1.7`: 1,286 | `0.1.12` and `0.1.13`: 1,286 pass                                                                  | 1,286 pass; W2 red (R5) | **NOT STUCK, use the official fix** |
| M3  | `optionator@0.8.3` (147)               | `word-wrap@1.2.3`: 147        | `1.2.5` and `@aashutoshrathi/word-wrap@1.2.6`: 147 pass                                            | 147 pass; W2 red (R5)   | **NOT STUCK, use the official fix** |

Rerun commands (one per row):

```bash
# M1: css-select 2.1.0 vs nth-check
git clone --depth 1 --branch v2.1.0 https://github.com/fb55/css-select.git && cd css-select
npm install --ignore-scripts
npm install --no-save nth-check@1.0.2 && npx mocha --reporter dot   # 155 passing
npm install --no-save nth-check@2.0.1 && npx mocha --reporter dot   # 135 passing, 20 failing

# M2: Express 4.19.2 vs path-to-regexp
git clone --depth 1 --branch 4.19.2 https://github.com/expressjs/express.git && cd express
npm install --ignore-scripts
npm install --no-save path-to-regexp@0.1.13
npx mocha --require test/support/env --reporter dot --check-leaks test/ test/acceptance/   # 1286 passing

# M3: optionator 0.8.3 vs word-wrap
git clone --depth 1 --branch 0.8.3 https://github.com/gkz/optionator.git && cd optionator
npm install --ignore-scripts
npm install --no-save word-wrap@1.2.5
./node_modules/.bin/mocha --reporter dot --ui tdd --require livescript test/*.ls   # 147 passing
```

## 2b. The Stuck List census (local Dec 3, CI Dec 4)

Predictions in `tribunal/census/preregister.json` (predictions commit `b4f5d8f`). Ten pairs on Node 22.11.0. Signed in Rekor 4243605708 at 2026-12-04 04:07:48 UTC, before any pair job ran. CI run 47264220051 reproduced every local number (pass and fail counts, verdicts, predictions held); results on `tribunal-log` under `census/runs/47264220051/`. Totals: 4 STUCK (one only on Node 22.11), 6 use the official fix, 7 of 7 blind predictions held, 3 of 3 known rows reproduced. Generated output: `docs/stuck-list.md`, `apps/viewer/public/stuck-list.json`. M1 to M3 are the rows above and are not blind. N1 to N7 are blind.

| #   | Pair (legacy to official fix, dependent)                                      | Result on Node 22.11.0                                                                                  | Verdict                      |
| :-- | :---------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------ | :--------------------------- |
| C1  | `d3-color` 1.4.1 to 3.1.0 under `d3-hcg` v0.0.7 (N2)                          | 79 pass on legacy; suite fails to load on the fix (`ERR_REQUIRE_ESM`)                                   | STUCK **only on Node 22.11** |
| C2  | `html-minifier` 3.5.21 to 5.0.1 under `node-rename-css-selectors` v4.1.0 (N3) | 58 pass on legacy; 37 pass on the fix, 4 test files fail to load (`Cannot find module 'html-minifier'`) | STUCK                        |
| C3  | `loader-utils` 0.2.17 to 1.4.1 under `cssnext-loader` 1.0.1 (N6)              | 5 pass on legacy; 3 pass and 2 fail on the fix (`parseQuery` requires a leading `?`)                    | STUCK                        |
| C4  | N1 `basic-ftp`, N4 and N5 `linkify-it`, N7 `path-to-regexp` 2.4.0             | every dependent test passes on the fix                                                                  | use the official fix         |

**C1 caveat (measured by the owner on Dec 4):** on Node 24.23 the official fix passes all 79 of `d3-hcg`'s tests, because newer Node can `require()` ES modules. N2 counts as stuck only with "on Node 22.11" attached. The rows that are stuck on every Node version we know of are M1, N3 and N6. Rerun: `node tribunal/census/run-pair.mjs --pair N2` under each Node version. The census scripts are hashed in the pre-registration, so this caveat lives here, in the copy and in the viewer, not in the generated `docs/stuck-list.md`.

## 3. Ecosystem facts (npm API, week 2026-11-26 to 2026-12-02) (all external)

| #   | Claim                                                                                                                                                                                                                                                                                                                         | Recheck                                                            |
| :-- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------- |
| E1  | Weekly downloads of the exact versions judged: `path-to-regexp@0.1.7` 8.52M, `nth-check@1.0.2` 5.72M, `word-wrap@1.2.3` 5.08M, `minimist@1.2.5` 2.93M, `ini@1.3.5` 1.76M, `ms@0.7.1` 1.04M. **Six judged: 25.0M. Three verified: 10.4M**                                                                                      | `https://api.npmjs.org/versions/<pkg>/last-week`                   |
| E2  | `nth-check` is stuck. Chain: `react-scripts@5.0.1 -> @svgr/webpack ^5.5.0 -> @svgr/plugin-svgo ^5.5.0 -> svgo ^1.2.2 -> css-select ^2.0.0 -> nth-check ^1.0.2`. The fix is 2.0.1, a major `^1.0.2` cannot reach, and forcing it breaks `css-select` (M1). `react-scripts@5.0.1` is the latest release, 2.73M weekly downloads | `npm view <pkg>@<ver> dependencies`; `npm view nth-check versions` |
| E4  | `word-wrap` and `minimist` are stuck only in stale lockfiles. `optionator@0.8.3` asks for `~1.2.3`, `rc@1.2.8` for `^1.2.0`. `optionator@0.9.3` switched to `@aashutoshrathi/word-wrap` (7.33M weekly)                                                                                                                        | `npm view optionator@0.9.3 dependencies`                           |
| E5  | Publish dates: `path-to-regexp@0.1.7` 2015-07-28; `ms@0.7.1` 2015-04-20; `nth-check@1.0.2` 2018-10-21                                                                                                                                                                                                                         | `npm view <pkg> time`                                              |
| E6  | `minimist@1.2.5` is affected by CVE-2021-44906 (GHSA-xvch-5gv4-984h, fixed 1.2.6) only. CVE-2020-7598 was fixed in 1.2.3                                                                                                                                                                                                      | `gh api "/advisories?affects=minimist"`                            |
| E7  | `path-to-regexp@0.1.x` advisories: GHSA-9wv6-86v2-598j / CVE-2024-45296 (<0.1.10), GHSA-rhx6-c78j-4q9w / CVE-2024-52798 (<0.1.12), GHSA-37ch-88jc-xwx2 / CVE-2026-4867 (<0.1.13)                                                                                                                                              | `gh api /advisories/<GHSA>`                                        |

(E3 was withdrawn: "Express 4 apps are stuck on path-to-regexp" is contradicted by M2.)

## 4. Public posts and pages (HTTP 200 on Dec 3; reopen before citing) (all external)

| #   | Claim                                                                                                                                                                                                      | URL                                                                                                                                                                      |
| :-- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | CRA pinned issue "Help, `npm audit` says I have a vulnerability in react-scripts!" (opened 2021-07-02, open, 130 comments, 733 thumbs-up). It says `npm audit` is "broken for front-end tooling by design" | https://github.com/facebook/create-react-app/issues/11174                                                                                                                |
| P2  | Dan Abramov, "npm audit: Broken by Design"                                                                                                                                                                 | https://overreacted.io/npm-audit-broken-by-design/                                                                                                                       |
| P3  | Create React App deprecated for new apps (Feb 14, 2025)                                                                                                                                                    | https://react.dev/blog/2025/02/14/sunsetting-create-react-app                                                                                                            |
| P4  | Sentry guide to the `nth-check` Dependabot alert                                                                                                                                                           | https://sentry.io/answers/github-dependabot-alert-inefficient-regular-expression-complexity-in-nth-check/                                                                |
| P5  | NestJS issue #13955 "path-to-regexp npm audit high vulnerable" (2024-09-10, 17 comments, 26 thumbs-up)                                                                                                     | https://github.com/nestjs/nest/issues/13955                                                                                                                              |
| P6  | `word-wrap` issue #32, ReDoS CVE-2023-26115                                                                                                                                                                | https://github.com/jonschlinkert/word-wrap/issues/32                                                                                                                     |
| P7  | Automattic `vip-cli` PR #1426 "fix CVE-2023-26115 by updating word-wrap to 1.2.6"                                                                                                                          | https://github.com/Automattic/vip-cli/pull/1426                                                                                                                          |
| P8  | Snyk `word-wrap` advisory                                                                                                                                                                                  | https://security.snyk.io/vuln/SNYK-JS-WORDWRAP-3149973                                                                                                                   |
| P9  | Express security release (March 30, 2026)                                                                                                                                                                  | https://expressjs.com/2026/03/30/security-releases.html                                                                                                                  |
| P10 | GHSA-37ch-88jc-xwx2                                                                                                                                                                                        | https://github.com/advisories/GHSA-37ch-88jc-xwx2                                                                                                                        |
| P11 | NVD CVE-2024-45296 and CVE-2021-44906                                                                                                                                                                      | https://nvd.nist.gov/vuln/detail/CVE-2024-45296 ; https://nvd.nist.gov/vuln/detail/CVE-2021-44906                                                                        |
| P12 | Vendors that sell patched old versions                                                                                                                                                                     | https://www.seal.security/ ; https://www.socket.dev/blog/certified-patches ; https://www.endorlabs.com/use-case/endor-patches ; https://herodevs.com/support/express-nes |
| P13 | EU CRA vulnerability-reporting obligations. Say "an auditable evidence trail", never "CRA compliant"                                                                                                       | https://digital-strategy.ec.europa.eu/en/policies/cra-reporting                                                                                                          |
| P14 | Similar Kiroween 2026 entries and a same-name project: `romilp619/exhume`, `maytheu/graveyard`, `swayamsgit/exhume`, `thomas-powers-jr/necro` (`@thomas-powers-jr/necro` v1.7.0)                           | https://github.com/romilp619/exhume ; https://github.com/maytheu/graveyard ; https://github.com/swayamsgit/exhume ; https://github.com/thomas-powers-jr/necro            |

## 5. Cut list (delete everywhere)

| Cut claim                                                                      | Reason                                                                                                         |
| :----------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------- |
| "Express 4 apps are stuck on `path-to-regexp`"                                 | Contradicted by M2: `0.1.13` passes 1,286 of 1,286                                                             |
| "ESLint 5/6 projects are stuck on `word-wrap`"                                 | Contradicted by E4 and M3                                                                                      |
| CRA issues `#11647` and `#13062`                                               | Both return HTTP 404                                                                                           |
| TechCrunch on Seal; Sonatype "18.6% unmaintained"                              | 403 and 404. Use P12                                                                                           |
| "25 million weekly downloads verified"                                         | 25.0M judged, 10.4M verified (E1)                                                                              |
| "63 of 63" presented as blind                                                  | Round 4 is a repair round (R3)                                                                                 |
| "Fixed for under one credit"; "1.4 to 4.7 credits"                             | Cost is 1.154 credits (R8). Range is 0.163 to 3.372 per run (R9)                                               |
| `minimist` CVE-2020-7598                                                       | Fixed in 1.2.3. `1.2.5` is CVE-2021-44906 (E6)                                                                 |
| "`path-to-regexp` is a 2014 package"; "Exploit Replay: 2015 package, 2,054 ms" | `path-to-regexp@0.1.7` is 2015; `nth-check@1.0.2`, the 2,054 ms package, is 2018 (E5, R11)                     |
| "`semver` refused for credits"                                                 | Refused as impure: reads `process.env` (R6)                                                                    |
| "`npm audit` vulnerabilities cleared"                                          | `npm audit` cannot evaluate `file:` packages. Say "advisory no longer applies: package replaced"               |
| Crew app "live collision referee"                                              | Never run inside Kiro Crew. Decision D1 in `docs/final-push-checklist.md`                                      |
| "Kiro CLI v3.0"                                                                | The version is 3.8.1 (`docs/raise/telemetry.json`)                                                             |
| "Other tools only suggest; Kiro physically blocks"; "Unlike every AI tool"     | Cursor and Claude Code also have blocking hooks                                                                |
| "The firewall is tamper-proof" or "enforced"                                   | Say "agent PRs are checked by a firewall and only a human merges"                                              |
| "Evidence chains" and "refuses to guess" as differentiators                    | `thomas-powers-jr/necro` uses them (P14). Use: strangers' tests, pre-registered, notarized, the exploit itself |
| `npx necro`, `npx necro-tribunal`, npm publishing                              | Unpublished, and `necro` is taken. Use `npm run haunt -- <url>`                                                |

## 6. Plain disclosures (state beside the relevant rows)

- `word-wrap`'s evidence is behavioural only: W2 red, W5 N/A.
- `nth-check`'s W1 is one test.
- `rc` counts 3 test scripts, not a test count.
- The poison control proves the rewrite loaded, not that every test exercised it.
- W3 is one dependent project per package.
