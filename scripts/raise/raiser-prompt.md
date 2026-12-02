# RAISE prompt (substituted per target by scripts/raise.mjs)

Resurrect `{{PACKAGE}}@{{VERSION}}` into `examples/{{CAP}}/` as a clean-room TypeScript rewrite that fixes advisory {{ADVISORY}}.

Inputs you may read:

- Legacy source (unmodified, oracle only): `examples/{{CAP}}/legacy/src/`
- Legacy adapter (defines the `run(input)` input shape): `examples/{{CAP}}/legacy/adapter.cjs`
- Advisory record from OSV: `raise/advisory.json`
- W0 self-check harness (read only): `.kiro/necronomicon/conformance/{{HARNESS}}.differential.ts`
- Capability config (read only): `examples/{{CAP}}/necro.config.json`
- Earlier rewrites, as the layout to follow: `examples/minimist-resurrected/`, `examples/ms-resurrected/`
- Code standards: `docs/CODE_HYGIENE.md`

Produce:

1. `examples/{{CAP}}/modern/src/{{NAME}}.ts`: strict TypeScript, named exports, a `run(input)` function with the adapter's input shape, and the package's public functions. No dependencies, no imports from `legacy/`.
2. `examples/{{CAP}}/modern/dropin.cjs` and `examples/{{CAP}}/modern/dropin.d.ts`: the legacy package's exact public API (same `module.exports` shape as `legacy/src/index.js`) on top of `./impl.cjs`, the CommonJS build of your source. See `examples/minimist-resurrected/modern/` for the pattern.
3. `examples/{{CAP}}/package.json`, `examples/{{CAP}}/tsconfig.json` (copy the minimist example's) and `examples/{{CAP}}/seed.json` (one locked requirement for the advisory).

Outside the advisory's superseded region the rewrite must behave exactly like the legacy package, including thrown error types and edge cases. Inside it, close the advisory: the attack input must run in linear time.

Check only with these commands (network and files outside this folder are blocked):

```
npx tsc -p examples/{{CAP}}/tsconfig.json
node packages/cli/dist/bin.js transmute {{CAP}}
```

Rules: never import from `legacy/`; do not edit the harness, the adapter or `necro.config.json`; stop when transmute reports VERIFIED_EQUIVALENT, or when you have tried your best fix twice for the same counterexample.
