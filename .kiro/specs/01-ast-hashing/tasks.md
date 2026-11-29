# Tasks: 01 AST hashing

- [x] T1 Scaffold `packages/core` (package.json, tsconfig, vitest). Exit: `npm run typecheck --workspace=@necro/core`.
- [x] T2 `sha256.ts` pure SHA-256 plus parity test against `node:crypto` (R1.6).
- [x] T3 `parse.ts` script-kind selection and error-tolerant parse (R1.1, R1.8, R1.9).
- [x] T4 `normalize.ts` canonical form (R1.2, R1.3, R1.4, R1.5).
- [x] T5 `symbols.ts` enumeration and ordering (R1.7, R1.10).
- [x] T6 Property suites 1 to 6 under `packages/core/test/hashing.property.test.ts`.
- [x] T7 Perf test: 2,000-line synthetic file hashed under 100 ms (R1.12).

Exit gate: `npm test --workspace=@necro/core` green.
