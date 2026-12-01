# Tribunal: verified facts (checked 2026-12-01 against public APIs)

These were checked before writing specs 09 to 12. They correct the plan where the plan was wrong.

## Targets

| Target | Weekly downloads of that exact version | Advisories affecting it (OSV) | Fixed in |
| :-- | --: | :-- | :-- |
| `path-to-regexp@0.1.7` | 8,532,341 | GHSA-9wv6-86v2-598j (CVE-2024-45296, 2 params in a segment) | 0.1.10 |
| | | GHSA-rhx6-c78j-4q9w (CVE-2024-52798, incomplete fix) | 0.1.12 |
| | | GHSA-37ch-88jc-xwx2 (CVE-2026-4867, 3+ params in a segment) | 0.1.13 |
| `minimist@1.2.5` | 2,949,672 | GHSA-xvch-5gv4-984h (CVE-2021-44906) | 1.2.6 |
| `ini@1.3.5` | 1,777,416 | GHSA-qqgx-2p2h-9c37 (CVE-2020-7788) | 1.3.6 |
| `ms@0.7.1` | 1,050,330 | GHSA-w9mr-4mfr-499f (CVE-2017-20162) | 2.0.0 |
| `semver@5.7.1` | 10,327,242 | GHSA-c2qf-rxjj-qqgw (CVE-2022-25883) | 5.7.2 |
| `JSONSelect@0.4.0` | n/a | none | n/a |
| `node-uuid@1.4.7` | n/a | none in OSV (deprecated, impure) | n/a |

Download numbers are from `api.npmjs.org/versions/<pkg>/last-week` on the date above and will drift.

## Corrections to the plan

1. **minimist@1.2.5 has one CVE, not two.** CVE-2020-7598 was fixed in 1.2.3. Only CVE-2021-44906 applies, so W2 runs once for minimist.
2. **ms@0.7.1 is the fix for CVE-2015-8315.** It is still affected by CVE-2017-20162 (fixed in 2.0.0). The `REDOS-MS` scar text in `examples/ms-resurrected/seed.json` cites both and must cite only CVE-2017-20162.
3. **path-to-regexp has a 2026 follow-up advisory.** CVE-2026-4867 (three or more parameters in one segment) is fixed only in 0.1.13. A rewrite that copies the 0.1.12 fix is still vulnerable.
4. **Express 4.19.2 is the last Express 4 release that pins `path-to-regexp@0.1.7`** (4.20.0 pins 0.1.10, 4.21.2 pins 0.1.12). W3 uses Express at the 4.19.2 tag.
5. **Kiro CLI on this machine is 2.5.1 and not logged in.** Headless RAISE (spec 11) needs `kiro-cli login` by the user before any run.
6. **W5 analyzer:** `recheck@4` runs in Node with its pure-JS backend. It reports the 0.1.7 output for `/:a-:b` as `vulnerable (polynomial)` in about 0.8 s and the 0.1.12 output as `safe`. `safe-regex2` cannot detect this class (both have star height 1), so it is not used as a fallback for path-to-regexp.
7. **W6 availability:** DefinitelyTyped has types matching the legacy line for `minimist` (1.2.x), `ini` (1.3.x, historical) and `ms` (0.7.x, historical). There are no types for `path-to-regexp@0.1`. Historical test files must be pinned to a DefinitelyTyped commit SHA.

## Upstream test cross-runs (path-to-regexp)

Run with mocha 10 against each `index.js` (before any rewrite existed):

| `index.js` | 0.1.7 suite | 0.1.12 suite |
| :-- | :-- | :-- |
| 0.1.7 | 41 pass, 0 fail | 43 pass, 6 fail |
| 0.1.12 | 41 pass, 0 fail | 49 pass, 0 fail |

0.1.12 keeps every 0.1.7 test green, so a rewrite can match 0.1.7 behaviour and carry the security fix at the same time.

## Healer tests (W2) identified from fix commits

| Target | Fix commit | Test |
| :-- | :-- | :-- |
| path-to-regexp | `f01c26a` (CVE-2024-52798) | `should generate a regex without backtracking` (exact regex for `/:a-:b`) |
| path-to-regexp | `7ccf02c` (CVE-2026-4867) | `should generate a regex without backtracking for 3+ params` (timing, 1,000 ms limit) |
| minimist | `34e20b8`, `bc8ecee`, `c2b9819`, `ef9153f` (CVE-2021-44906) | prototype-pollution tests added by the fix |
| ini | `56d2805` (CVE-2020-7788) | `test/proto.js` |
| ms | `caae298` (CVE-2017-20162) | to be extracted; may be a code-only fix (then W2 is `N/A` with reason) |

## W3 dependents (strangers)

| Target | Dependent pinning the legacy range |
| :-- | :-- |
| path-to-regexp@0.1.7 | `express@4.19.2` (pins `0.1.7` exactly) |
| ini@1.3.5, minimist | `rc@1.2.8` (`ini ~1.3.0`, `minimist ^1.2.0`) |
| minimist@1.2.5 | `mkdirp@0.5.5` (`minimist ^1.2.5`) |
| ms@0.7.1 | `debug@2.2.0` (pins `ms 0.7.1`) |
