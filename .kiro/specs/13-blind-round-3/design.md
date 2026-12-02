# Design: Blind round 3

## Order of events (each step is its own commit)

1. **Judges** (judge-only commit): `tribunal/targets.json` entries for `word-wrap` and `nth-check`; W3 location check and poison control; blind-round support in `preregister.mjs`, `plan.mjs`, `build-matrix.mjs`, `tribunal.yml`. Validated with `--subject legacy` and `--subject control` only.
2. **Pre-registration** (commit touching only `tribunal/rounds/round-3/preregister.json` and `tribunal/ACTIVE_ROUND`): expected verdicts for every row, `blind.targets: ["word-wrap", "nth-check"]`. The push runs `tribunal.yml`, which signs the file with cosign (Rekor entry), appends the bundle to `tribunal-log`, and skips the cell and verdict jobs because the blind rewrites do not exist.
3. **Harness** (headless): `node scripts/raise.mjs adversary <target>` runs `necro-adversary` in an exported workspace. The harness, adapter and config are copied back and committed.
4. **Rewrite** (headless): `node scripts/raise.mjs raiser <target>` runs `necro-raiser` in a second exported workspace with the sandbox on. The rewrite is copied back and committed unchanged, whatever its W0 verdict.
5. **Judge request** (commit touching only `tribunal/rounds/round-3/judge-request.json`): the push re-runs `tribunal.yml`, which verifies the round 3 bundle already in `tribunal-log` instead of signing again, checks that each blind rewrite's first commit descends from the pre-registration commit, runs every cell, and appends the signed matrix.

## Workspaces

| | adversary | raiser |
| :-- | :-- | :-- |
| Location | `~/.necronomicon-raise/<target>-adversary-<time>` | `~/.necronomicon-raise/<target>-raiser-<time>` |
| Contents | legacy oracle, OSV record, `packages/core/src`, existing harnesses, adapters and configs | `git archive HEAD` minus `tribunal/`, `.github/`, `apps/`, `docs/` (except `CODE_HYGIENE.md`), `power/`, README, ABOUT, `.kiro/specs`, `.kiro/hooks`, plus a clone of `node_modules` and built `dist/` |
| Tools | read, write | read, write, shell |
| Read allow | workspace, excluding `examples/*/modern/**` | workspace |
| Write allow | the harness, the adapter, the legacy `package.json`, `necro.config.json` | `examples/<cap>/**` except `legacy/` and `necro.config.json` |
| Shell | none | `node`, `npx tsc`, `ls`, `cat`, `head`, `tail`, `grep`, `wc`, `mkdir`; sandbox `fsMode: block`, network blocked |

The workspace lives under the home directory, not `/tmp`, because probe 5 showed `/tmp` stays readable inside the sandbox. Probe 6 showed the sandboxed shell cannot read `~/Documents/...`, where the main checkout lives.

## Telemetry

`docs/raise/telemetry.json` gets one record per run: target, phase, attempt, the commit it was exported from, start time, wall seconds, exit code (124 on timeout), W0 verdict (raiser only), files copied back, and any usage or credit fields found in the stream-json events. Nothing is estimated.
