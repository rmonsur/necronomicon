# 5-package benchmark

| Package                               | Verdict                      | Legacy LOC deleted | Modern TS LOC | Differential trials | Scars guarded                                                                  | p95 `necro record` (logic / whole process) |
| :------------------------------------ | :--------------------------- | -----------------: | ------------: | ------------------: | :----------------------------------------------------------------------------- | -----------------------------------------: |
| optimist 0.3.7 (MIT, 2014)            | **VERIFIED EQUIVALENT**      |                399 |           163 |       2,000 / 2,000 | CVE-2020-7598                                                                  |                             30.7ms / 405ms |
| JSONSelect 0.4.0 (ISC, 2012)          | **VERIFIED EQUIVALENT**      |                485 |           476 |       2,000 / 2,000 | TYPEOF-NULL, ESCAPED-QUOTE, HASOWN-KEY                                         |                             44.2ms / 421ms |
| ms 0.7.1 (MIT)                        | **VERIFIED EQUIVALENT**      |                114 |            79 |       2,000 / 2,000 | REDOS-MS, LENGTH-CAP                                                           |                             21.4ms / 413ms |
| ini 1.3.5 (ISC)                       | **VERIFIED EQUIVALENT**      |                164 |           180 |       2,000 / 2,000 | CVE-2020-7788                                                                  |                             32.4ms / 421ms |
| node-uuid 1.4.7 (MIT), impure holdout | **REFUSED (honest holdout)** |   0 (161 retained) |           N/A |              Halted | nondeterministic-or-process: Math.random; io-module: crypto; clock: new Date() |                             31.2ms / 402ms |

_Measured by `npm run bench` on darwin/arm64, Node v22.11.0, 30 `necro record` runs per package. LOC counts non-blank, non-line-comment lines. "Logic" is the hashing and file rewrite reported by the command; "whole process" includes Node start-up and loading the TypeScript compiler._
