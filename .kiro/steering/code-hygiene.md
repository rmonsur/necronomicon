---
inclusion: fileMatch
fileMatchPattern: "{packages/**,apps/**,examples/**/modern/**,power/**}"
---

# Code Hygiene (summary)

Full text: #[[file:docs/CODE_HYGIENE.md]]

Hard rules while editing source:

- Strict TypeScript, ESM, named exports, no `any`, no `!`.
- `@necro/core` is pure and isomorphic: no `node:*` outside `*-io.ts`, no clock/random without injection.
- Validate external input with zod; reject `__proto__`/`constructor`/`prototype` keys.
- Network only in `summon-io.ts`, `tribunal/**` runners and the viewer's `exhume/fetch.ts`; public keyless endpoints only.
- Rewrites (`examples/*/modern/**`) and judges (`tribunal/**`) never change in the same commit.
- Typed results for expected failures; core never logs.
- Tests ship with the change; property tests use explicit `seed` and `numRuns`.
- Conventional Commits, small commits, push after each green milestone.
- Run `npm run typecheck && npm run lint && npm test` before declaring a task done.
