# Requirements: AST Normalization and Symbol Hashing

Derived from `design.md`. EARS syntax.

| ID | Requirement |
| :-- | :-- |
| R1.1 | WHEN source text is parsed THE SYSTEM SHALL use the TypeScript Compiler API with `allowJs` and no WASM or native modules. |
| R1.2 | WHEN two sources differ only in whitespace or line breaks THE SYSTEM SHALL produce identical symbol hashes. |
| R1.3 | WHEN two sources differ only in comments (line, block, JSDoc) THE SYSTEM SHALL produce identical symbol hashes. |
| R1.4 | WHEN the same source is hashed repeatedly THE SYSTEM SHALL return the same 64-character lowercase hex SHA-256. |
| R1.5 | WHEN an identifier, literal, operator, or statement in a symbol changes THE SYSTEM SHALL produce a different hash for that symbol. |
| R1.6 | WHEN `sha256Hex` receives any string THE SYSTEM SHALL return the same digest as Node `crypto` SHA-256 over its UTF-8 bytes. |
| R1.7 | WHEN top-level declarations are reordered THE SYSTEM SHALL keep each symbol's hash unchanged. |
| R1.8 | WHEN the file extension is `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, or `.cjs` THE SYSTEM SHALL choose the matching script kind. |
| R1.9 | WHEN the source contains syntax errors THE SYSTEM SHALL still return the symbols it can recover and SHALL NOT throw. |
| R1.10 | WHEN `extractSymbols` is called THE SYSTEM SHALL return symbols sorted by name, then start line. |
| R1.11 | WHILE running in a browser THE SYSTEM SHALL NOT import any `node:*` module from `@necro/core` logic. |
| R1.12 | WHEN a 2,000-line file is hashed THE SYSTEM SHALL complete in under 100 ms on a developer laptop. |

## Properties (fast-check, 1,000 runs, fixed seed)

1. whitespace invariance (R1.2)
2. comment invariance (R1.3)
3. hash determinism (R1.4)
4. mutation sensitivity (R1.5)
5. sha256 parity with Node crypto (R1.6)
6. declaration-order independence (R1.7)
