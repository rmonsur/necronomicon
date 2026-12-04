# Code Hygiene Guidelines (for humans and agents)

These rules apply to every package in this repository. Kiro agents load them through
`.kiro/steering/code-hygiene.md` (scoped `fileMatch`, never `inclusion: always`).
Automated gates enforce what can be enforced: `npm run typecheck`, `npm run lint`,
`npm run format:check`, `npm test`. Anything a gate cannot check is a review rule here.

## 1. Language and compiler

1. TypeScript only, ESM only (`"type": "module"`). Legacy fixtures under `examples/*/legacy/` are the only JavaScript in product code, and they are read-only. Repository tooling under `scripts/` and `tribunal/` is plain Node ESM (`.mjs`), so it runs on a fresh clone without a build step; drop-in entries (`examples/*/modern/dropin.cjs`) are CommonJS because they replace a CommonJS package.
2. `tsconfig.base.json` is strict and must not be loosened per package: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`.
3. No `any`. Use `unknown` and narrow. A `// eslint-disable` needs a one-line reason and must be the narrowest scope possible.
4. No non-null assertions (`!`) and no `as` casts that widen. Casts are allowed only at a validated trust boundary (parsed JSON, `ts` compiler internals) and are wrapped in a typed guard.
5. Named exports only. No default exports (except where a framework requires one, e.g. Next.js `page.tsx`).

## 2. Structure

1. One concept per file. Soft limit 300 lines per file, 50 lines per function, 4 parameters per function (use an options object beyond that).
2. Dependency direction is one-way: `core` has no dependency on `cli`, `mcp-server`, or `viewer`. `cli` and `mcp-server` are thin adapters over `core`.
3. Functional core, imperative shell. `@necro/core` logic is pure (data in, data out). File system, git, clock, and process access live in clearly named I/O modules (`*-io.ts`) or are injected.
4. `@necro/core` must be isomorphic (Node and browser): no `node:*` imports outside `*-io.ts` modules, no `Buffer`, no `process`.
5. No circular imports. Public surface is only what `src/index.ts` re-exports.

## 3. Determinism and safety (product invariants)

1. No `Date.now()`, `Math.random()`, or `new Date()` in core logic. Inject a `clock` or `seed`. Timestamps in receipts come from the caller.
2. No LLM calls and no telemetry anywhere. `@necro/core`, the MCP server, `necro record/gate/transmute` and the viewer's prover make no network calls. Network is allowed only in three named places, each limited to public, keyless endpoints: `packages/cli/src/summon/summon-io.ts` (SUMMON), `tribunal/**` runners (pinned public artifacts, see `.kiro/steering/tribunal-firewall.md`), and `apps/viewer/src/exhume/fetch.ts` (Try Any npm Package: `registry.npmjs.org`, `api.osv.dev`, `cdn.jsdelivr.net`). One developer tool is outside the product and documented as an exception: `scripts/raise.mjs` starts Kiro CLI (an LLM agent) to write a rewrite, fetches one advisory record from `api.osv.dev`, and writes a local measurement file (`docs/raise/telemetry.json`) that is committed, never sent anywhere. Nothing it produces is imported by a package. `necro haunt` (spec 14) reuses SUMMON's fetcher from `summon-io.ts` for its `api.osv.dev` lookup, and only after the user's consent runs `git clone` of a `github.com` URL, `npm ci`, `npm test` and `npm pack` as child processes (`packages/cli/src/haunt/exec.ts`); `--dry-run` runs none of them. No API key may be required; an optional `GITHUB_TOKEN` is never logged or written to output.
3. Sorting is explicit and stable. Never rely on object key or file system ordering when producing hashes, receipts, or JSON files. Serialise with sorted keys.
4. Never use `eval`, `new Function`, or dynamic `require` in packages. The only exception is `apps/viewer/src/sandbox/`, which runs user-edited code in the browser and is documented as such.
5. Treat all file contents, CLI arguments, and MCP tool arguments as untrusted. Validate at the boundary with a schema (`zod`). Reject `__proto__`, `constructor`, and `prototype` keys when building objects from external input; prefer `Map` or `Object.create(null)`.
6. Hook commands (`necro record`) must always exit `0` and finish in under 500 ms. `necro gate` exits `2` only for a locked-scar breach or an active swarm collision.

## 4. Errors and logging

1. Expected failures return a typed result (`{ ok: true, value } | { ok: false, error }`). Exceptions are for programmer errors.
2. Error messages state what failed, with which input, and what to do next. No empty `catch`.
3. Core never calls `console.*`. CLI and MCP adapters own all output. CLI writes results to stdout and diagnostics to stderr.

## 5. Naming and style

1. `camelCase` values and functions, `PascalCase` types and components, `SCREAMING_SNAKE_CASE` only for true constants, `kebab-case.ts` file names.
2. Names say what a thing is, not how it is implemented. Booleans read as predicates (`isLocked`, `hasDrifted`).
3. Comments explain why, not what. No commented-out code. No `TODO` without a spec task ID (`TODO(spec-05/T3)`).
4. Prettier decides formatting. Do not hand-format.

## 6. Tests

1. Every module ships with tests in the same change. Tests live in `test/` beside `src/` and mirror its file names.
2. Invariants use property-based tests (`fast-check`) with a fixed seed in CI (`seed` and `numRuns` explicit). Example-based tests cover specific regressions (each Scar gets one test with its `regressionVector`).
3. Tests are hermetic: no network, no reliance on the working directory, temp dirs via `fs.mkdtemp`.
4. A failing test is fixed or the requirement is superseded through `necro supersede`. Tests are never deleted or skipped to get green.

## 7. Git workflow

1. Commit small and often; push after each green milestone. No single large push.
2. Conventional Commits: `feat(core): ...`, `fix(cli): ...`, `docs: ...`, `test(core): ...`, `chore: ...`, `spec(05-mcp-cli): ...`.
3. Each commit passes `npm run typecheck && npm test` for the packages it touches.
4. Never commit secrets, `node_modules`, build output, or `.env`. `/.kiro/` is always committed.
5. Do not rewrite pushed history.

## 8. Dependencies

1. Prefer the standard library and TypeScript compiler API. Each new dependency needs a one-line justification in the PR or commit body.
2. Pin through the lockfile. No `postinstall` scripts, no native addons, no WASM.
3. Runtime dependencies of `@necro/core`: `typescript`, `fast-check`, `zod`, and `tsx` (used only by the Node-only `@necro/core/node` entry to load TypeScript capability harnesses). Keep it that way unless a spec says otherwise.

## 9. Agent working rules

1. Read the active spec (`.kiro/specs/<id>/`) before editing. Implement tasks in order and tick them in `tasks.md` in the same commit as the code.
2. Do not widen scope. Anything not in a requirement is a proposal, not a change.
3. `necro-adversary` never reads `modern/src/`. The implementing agent never edits `.kiro/necronomicon/conformance/`.
4. Before finishing a task: typecheck, lint, test, and run the phase exit gate listed in `tasks.md`. Report measured numbers, never estimated ones.
5. Do not invent benchmark numbers. A cell is `[Measured]` until `npm run bench` writes it.
