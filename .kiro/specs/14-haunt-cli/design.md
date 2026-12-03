# Design: haunt CLI

## Placement

- `packages/cli/src/commands/haunt.ts`: the command. `packages/cli/src/banner.ts`: banner and colour. Root `package.json` gets one script: `"haunt": "node packages/cli/dist/bin.js haunt"`.
- Reuse, do not rewrite: W3's install-from-tarball and tree-hash location check (`tribunal/witnesses/`), `scripts/build-dropins.mjs` for packing, `@necro/core` purity detection for the refusal, the OSV client already used by SUMMON (`packages/cli/src/summon`).
- `tribunal/**` is read, never edited, by this lane. If a W3 function cannot be imported as is, copy the smallest part into `packages/cli/src/haunt/` with a comment naming the source file and commit, and open a note in the pull request. Do not edit the judge.

## Flow

```
parse + validate URL (R14.11)
  -> confirm (R14.2)
  -> clone (argv array, --depth 1, ref) into mkdtemp
  -> baseline: npm ci, npm test        (red baseline: stop, exit 1, say so)
  -> OSV batch over the lockfile; for each advisory with a patched version:
       chain  = path from root to the vulnerable package
       official = override to first patched version, rerun tests
         green  -> RECOMMEND_OFFICIAL (print overrides snippet)
         red    -> STUCK
                    drop-in judged? -> pack tarball, override, location check, rerun
                    impure?         -> REFUSED(reason)
                    else            -> --raise ? preregister + raise.mjs : NO_REWRITE
  -> ledger (R14.7); cleanup in finally (R14.8)
```

## Judged drop-ins

A drop-in counts as judged when `examples/<cap>/dropin/` exists and the package's latest round matrix on `tribunal-log` (read from the committed viewer data, no network) says VERIFIED. For `nth-check@1.0.2` that is round 4. The ledger prints the Rekor link from that round's matrix. Red cells are printed, not hidden.

## Test strategy

- Unit: URL validation (accept and reject lists), banner selection by columns and env, `--dry-run` output, ledger formatting, `finally` cleanup on a thrown error.
- Integration, offline: a fixture repo under `packages/cli/test/fixtures/` with a tiny dependent and a fake advisory feed. It must be labelled a fixture in its README and in the test names. It is never shown as a result.
- Gates: the two commands in requirements run once for real, with network, and their output is saved to `docs/haunt-runs/` with the date and the Node version. Those files are the evidence for the video.

## Banner

Two arrays of Braille lines (60 and 42 columns) from `necronomicon-final-tasks.md` section 6.3, with the dual-tone colouriser: wings spectral violet, skull pale bone, title emerald, version brass, strapline crimson and bone. Strapline: `THE STUCK LIST · ZERO SELF-AUTHORED JUDGES · REKOR-SIGNED`. Colour only when `useColor`.

Provenance of the skull art is an open human item (checklist H2). Until the owner answers, the banner ships behind the same flags but the README does not describe it as original.
