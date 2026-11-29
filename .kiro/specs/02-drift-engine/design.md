# Design: Drift Engine and Two-Tier Gate (Design-First)

Status: implemented in `packages/core/src/{model,drift,quarantine,gate,swarm}.ts` and `*-io.ts`.

## Concepts

- **Requirement**: an EARS clause with `id`, `text`, `status`, `locked`, optional `scarId`, and `anchors` (file, symbol, hash at bind time).
- **Scar**: a historical failure (CVE, revert, incident) with a `regressionVector`. A requirement derived from a scar is `locked: true`.
- **Status**: `bound` (anchors match), `suspect` (an anchor hash differs), `orphaned` (anchor symbol missing), `superseded` (retired by a human decision).
- **Two tiers**: soft drift on a flexible requirement is `exit 0` plus a quarantine entry. A locked requirement that is `suspect` or `orphaned` is a hard gate (`exit 2`).

## Data (all under `.kiro/necronomicon/`)

- `map.json` is the source of truth. Keys sorted, 2-space indent, trailing newline.
- `quarantine.md` is generated from `map.json`. It is never edited by hand.
- `swarm.json` holds the last `check_swarm` result.

```ts
interface Anchor { file: string; symbol: string; hash: string }
interface Requirement { id: string; text: string; status: Status; locked: boolean; scarId?: string; anchors: Anchor[]; history: HistoryEntry[] }
interface Scar { id: string; title: string; kind: "cve" | "revert" | "incident"; source: string; regressionVector: unknown; requirementIds: string[] }
interface NecroMap { version: 1; requirements: Requirement[]; scars: Scar[] }
```

## Pure functions (the testable core)

```ts
applySymbols(map, file, symbols): NecroMap      // re-evaluate anchors that live in `file`
evaluateAll(map, symbolsByFile): NecroMap
renderQuarantine(map): string
decideGate(map, swarm): { exitCode: 0 | 2; reasons: GateReason[] }
supersede(map, id, opts): Result<NecroMap, SupersedeError>
```

I/O wrappers (`drift-io.ts`) read the file, call the pure function, write `map.json` and `quarantine.md`, and return `elapsedMs`. `recordFile` never throws and swallows nothing silently: it returns `{ ok: false, error }` and the CLI still exits 0.

## Swarm collision (`swarm.ts`)

Input: a list of worktree roots. For every anchor, hash the symbol in each worktree. A worktree is "modified" when its hash differs from the anchor hash. If two or more worktrees are modified with different hashes, a `SwarmCollision { requirementId, symbol, workers: [{ root, hash }] }` exists.

## Invariants

I1 quarantine idempotence: `applySymbols` twice with the same symbols yields an equal map and equal `quarantine.md`.
I2 scar-lock monotonicity: no sequence of `applySymbols` calls turns `locked: true` into `false`. Only `supersede` with `allowLocked` may change a locked requirement's status, and it records a history entry.
I3 gate soundness: `exitCode === 2` if and only if a locked requirement is `suspect`/`orphaned`, or a collision exists.
