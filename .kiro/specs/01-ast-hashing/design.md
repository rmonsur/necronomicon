# Design: AST Normalization and Symbol Hashing (Design-First)

Status: implemented in `packages/core/src/{sha256,parse,normalize,symbols}.ts`

## Goals and non-functional constraints

- Pure JS. TypeScript Compiler API (`ts.createSourceFile`, `allowJs`), no WASM, no native addons.
- Isomorphic: same code runs in Node, MCP, and the browser viewer.
- Deterministic: same bytes in, same hash out, on every machine.
- Fast: hashing one source file (<= 2,000 lines) takes well under 100 ms so `necro record` fits the 500 ms budget.

## Architecture

```
source text + file name
   │  parse.ts      createSourceFile(setParentNodes=false), scriptKind from extension
   ▼
ts.SourceFile
   │  symbols.ts    enumerate top-level symbols (+ class members)
   ▼
Symbol nodes ──► normalize.ts  canonical token string (no trivia, no comments)
   │
   ▼  sha256.ts     pure-JS SHA-256 (UTF-8 bytes) → 64-char hex
SymbolRecord { id, name, kind, startLine, endLine, hash }
```

## Interfaces

```ts
interface SymbolRecord { file: string; name: string; kind: SymbolKind; startLine: number; endLine: number; hash: string }
type SymbolKind = "function" | "class" | "method" | "variable" | "export" | "expression";
function sha256Hex(text: string): string;
function parseSource(fileName: string, text: string): ts.SourceFile;
function canonicalize(node: ts.Node, sf: ts.SourceFile): string;
function hashNode(node: ts.Node, sf: ts.SourceFile): string;
function extractSymbols(fileName: string, text: string): SymbolRecord[]; // sorted by name, then startLine
```

## Canonical form

Depth-first walk using `ts.forEachChild` (which skips trivia and JSDoc). Per node emit `SyntaxKind` name, then:
- leaf nodes (no children): the token text (`node.getText(sf)`), which covers identifiers, literals, keywords;
- nodes with a numeric `operator` property (prefix/postfix unary, type operator): the operator kind;
- `VariableDeclarationList`: the `let`/`const`/`var` flag;
- children wrapped in `(` `)` so sibling grouping is unambiguous.

Whitespace, comments, and line breaks never reach the output. Identifier renames and literal changes do.

## Symbol enumeration rules

1. `function f` / `class C` / `const x = ...` (one symbol per declarator) at top level.
2. `exports.name = ...` and `module.exports = ...` expression statements become `exports.name` / `module.exports`.
3. Class methods and constructors become `C.method` symbols; the class symbol hashes the whole class.
4. `export default` becomes `default`.
5. Other top-level expression statements get `expr:<n>` where `n` is the ordinal among such statements.
6. A symbol hash depends only on that symbol's own subtree, never on neighbours or position.

## Correctness properties (verified by fast-check, see 01 requirements)

P1 whitespace invariance, P2 comment invariance, P3 determinism, P4 mutation sensitivity, P5 sha256 equals Node crypto, P6 symbol hash independent of declaration order.

## Risks

- Parenthesised expressions hash differently from unparenthesised ones. Accepted: they are different AST shapes and the lock is conservative.
- Automatic semicolon insertion yields identical ASTs to explicit semicolons for most statements. Accepted.
