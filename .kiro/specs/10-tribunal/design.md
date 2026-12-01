# Design: The Tribunal

## Layout

```
tribunal/
  targets.json             pinned upstream repos, tags, SHAs, test commands, fix commits, dependents, PoCs, DT SHAs
  corpora/<target>.json    committed real-world input snapshots with provenance (package@version, file)
  rounds/round-N/
    preregister.json       expected verdicts + SHA-256 of targets.json, corpora and runners
    cells/<target>.<W>.json one result per cell (CI artifact, committed after the round)
    matrix.json            aggregate + Rekor metadata
  witnesses/w1-author.mjs ... w6-typesmith.mjs
  lib/                     shared helpers: sandbox dirs, git checkout, npm install, TAP and mocha parsing, drop-in swap
  run.mjs                  CLI entry: --witness --target --round --out
  build-matrix.mjs         cells + preregister -> matrix.json
  action.yml               reusable composite action
.github/workflows/tribunal.yml
```

## Drop-in packages

Witnesses W1, W3 and W6 need the rewrite to look exactly like the legacy npm package. `scripts/build-dropins.mjs` compiles `examples/<cap>/modern/dropin.ts` (legacy public API, implemented by the rewrite) to `examples/<cap>/dropin/{package.json,index.js,index.d.ts}` with the legacy package name and version. Swapping is done by overwriting the legacy entry file (W1) or `npm overrides` with a `file:` path (W3).

## Cell result shape

```json
{ "target": "path-to-regexp", "witness": "W1", "round": 1, "expected": "PASS",
  "observed": "PASS", "detail": { "legacy": {"pass": 41, "fail": 0}, "rewrite": {"pass": 41, "fail": 0}, "diff": [] },
  "startedAt": "...", "runUrl": "https://github.com/rmonsur/necronomicon/actions/runs/..." }
```

## CI flow

```
preregister  (checkout, verify preregister committed and hashes match, cosign sign-blob, record Rekor index)
  └─ cells   matrix over (target, witness): node tribunal/run.mjs ... -> upload artifact
       └─ verdict  download artifacts, build-matrix.mjs, cosign sign-blob matrix.json, upload, commit to tribunal-log branch
```

The `tribunal-log` branch is append-only. The viewer build reads it.

## Superseded regions (pre-registered, from advisory text)

- path-to-regexp: two or more parameters in one segment separated by anything other than `.` and without a custom pattern (GHSA-9wv6, GHSA-37ch).
- minimist, ini: keys or sections that contain `__proto__`, `constructor` or `prototype` (GHSA-xvch, GHSA-qqgx).
- ms: inputs over 100 characters that start with a digit run (GHSA-w9mr input class).

W4 reports divergences inside a superseded region separately and they do not fail the cell.
