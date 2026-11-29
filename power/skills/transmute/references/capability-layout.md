# Capability layout

```
examples/<cap>/
  necro.config.json     id, legacy {source, adapter, export}, modern {source, export}, harness, trials, seed, isolatedImpurity
  legacy/src/...        unmodified legacy source, original licence kept
  legacy/adapter.cjs    exposes the legacy code as a pure function of one input object
  modern/src/...        the clean-room rewrite (single file)
.kiro/necronomicon/conformance/<cap>.differential.ts   exports buildCapability({ legacy, modern })
```

`isolatedImpurity` lists purity findings an adapter isolates (rule, detail, reason). Anything not listed makes `verify_transmutation` return `REFUSED`.
