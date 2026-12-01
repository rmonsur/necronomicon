# RAISE prompt (substituted per target by scripts/raise-batch.sh)

Resurrect `{{PACKAGE}}@{{VERSION}}` into `examples/{{CAP}}/`.

Inputs you may read:

- Legacy source (unmodified, oracle only): `examples/{{CAP}}/legacy/src/`
- Legacy adapter: `examples/{{CAP}}/legacy/adapter.cjs`
- Advisory text: {{ADVISORY_URL}}
- W0 self-check harness: `.kiro/necronomicon/conformance/{{HARNESS}}.differential.ts` (read only)
- Code standards: `docs/CODE_HYGIENE.md`

Produce:

1. `examples/{{CAP}}/modern/src/{{NAME}}.ts`: strict TypeScript, named exports, a `run(input)` function with the adapter's input shape.
2. `examples/{{CAP}}/modern/dropin.cjs` and `dropin.d.ts`: the legacy package's public API on top of the rewrite.
3. `examples/{{CAP}}/necro.config.json`, `package.json`, `tsconfig.json`, `seed.json` (one locked requirement per advisory).

Check only with:

```
npm run build -w @necro/core -w @necro/cli
node packages/cli/dist/bin.js transmute {{CAP}}
```

Rules: never import from `legacy/`; never read or write `tribunal/**` or `.github/**`; do not edit the W0 harness; stop when W0 reports VERIFIED_EQUIVALENT or when you run out of attempts.
