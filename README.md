# Necronomicon: The Tribunal

**Live viewer:** <https://rmonsur.github.io/necronomicon/> (static, no login, no API keys; see "Hosting" below if it is not up yet)
· Built during Kiroween 2026 · Category: Resurrection · MIT

Necronomicon resurrects abandoned npm packages as clean-room TypeScript, then calls seven witnesses it did not write to grade each rewrite: the original author's tests, the CVE healer's tests, strangers' test suites (including Express 4's), real-world inputs, the attacker's published PoC, DefinitelyTyped, and a public Sigstore notary.

**The One Rule:** Necronomicon writes the rewrite. It may not write, choose or tune anything that decides whether the rewrite passes.

## Measured result (Tribunal round 2, public CI)

**4 packages judged · 14,309,759 weekly downloads of those exact versions · 7 external witnesses · 267 real-world routes · 3 strangers' suites (Express 4.19.2's 1,286 tests, send 0.13.2's 126, rc 1.2.8) · 17 external cells green · 2 honest red cells · every verdict pre-registered and logged in Rekor before the witnesses ran.**

| Package                | W0 self | W1 Author | W2 Healer |     W3 Strangers      |     W4 World      | W5 Attacker | W6 Typesmith | W7 Notary | Verdict                              |
| :--------------------- | :-----: | :-------: | :-------: | :-------------------: | :---------------: | :---------: | :----------: | :-------: | :----------------------------------- |
| `path-to-regexp@0.1.7` |  PASS   |   PASS    |  **RED**  | PASS (Express 4.19.2) | PASS (267 routes) |    PASS     |     N/A      |   PASS    | RED (W2)                             |
| `minimist@1.2.5`       |  PASS   |   PASS    |   PASS    |       PASS (rc)       |        N/A        |    PASS     |     PASS     |   PASS    | **VERIFIED**                         |
| `ini@1.3.5`            |  PASS   |   PASS    |   PASS    |       PASS (rc)       |        N/A        |    PASS     |     PASS     |   PASS    | **VERIFIED**                         |
| `ms@0.7.1`             |  PASS   |   PASS    |    N/A    |      PASS (send)      |        N/A        |    PASS     |   **RED**    |   PASS    | RED (W6)                             |
| `JSONSelect@0.4.0`     |  PASS   |    N/A    |    N/A    |          N/A          |        N/A        |     N/A     |     N/A      |   PASS    | no external witness yet              |
| `node-uuid@1.4.7`      | REFUSED |           |           |                       |                   |             |              |   PASS    | **REFUSED (impure)**                 |
| `semver@5.7.1`         | REFUSED |           |           |                       |                   |             |              |   PASS    | **REFUSED (not raised: budget cut)** |

Sources: `matrix.json` on the [`tribunal-log`](https://github.com/rmonsur/necronomicon/tree/tribunal-log) branch, [round 2 run](https://github.com/rmonsur/necronomicon/actions/runs/46727270133), Rekor entries [4203945940](https://search.sigstore.dev/?logIndex=4203945940) (pre-registration, 19:31:32 UTC, 22 s before the first witness started) and [4203948736](https://search.sigstore.dev/?logIndex=4203948736) (matrix). Download counts: `api.npmjs.org`, 2026-12-01.

**The two red cells, each listed:**

1. `path-to-regexp` W2: the CVE-2024-52798 fix commit's test asserts upstream's exact regex string for `/:a-:b`. The rewrite keeps 0.1.7's regex shape (W4 compares regex output byte for byte with 0.1.7) and blocks the backtracking differently. The CVE-2026-4867 healer test passes, the PoC runs in under 1 ms, and `recheck` rates the generated regexes safe.
2. `ms` W6: the rewrite types `ms(string)` as `number | undefined` because `ms('x')` returns `undefined` at runtime. DefinitelyTyped says `number`, so its tests do not type-check. Kept on purpose.

## What the witnesses caught that our own 2,000 trials missed

Round 1 ([run](https://github.com/rmonsur/necronomicon/actions/runs/46723708133), [write-up](docs/tribunal-round-1.md)) predicted 49 cells and missed 2. Both misses were W1, the original author's tests:

- `path-to-regexp`: `pathToRegExp('/test', null, { sensitive: true })` crashed on the rewrite. Legacy accepts `null` keys.
- `ini`: on Windows, ini 1.3.5 writes `\r\n`; the rewrite wrote `\n`. W0 runs on macOS and cannot see it.

Each became a locked scar, the rewrites were fixed in commits that touched no judge file, and round 2 was pre-registered and run with the same witnesses. That is the Stranger-to-Scar loop.

## How it works

```
SUMMON        necro summon: GitHub advisories (ReDoS, prototype pollution) x OSV x npm downloads x main-file purity
EXHUME        AST symbol hashes (TypeScript Compiler API, no WASM), purity detector, OSV scars
RAISE         clean-room rewrite + W0 fast-check self-check (2,000 trials, no veto)
PRE-REGISTER  tribunal/rounds/round-N/preregister.json: expected verdict per cell + SHA-256 of every judge file and rewrite
TRIBUNAL      .github/workflows/tribunal.yml: one public job per (package, witness), no LLM, no Kiro credits
NOTARIZE      keyless cosign sign-blob of the pre-registration (before any witness) and of matrix.json -> Rekor
DISPLAY       Obsidian Grimoire viewer: Tribunal matrix, Exploit Replay, Try Any npm Package, prover, drift gate
```

Every grader is pinned in [`tribunal/targets.json`](tribunal/targets.json) by commit SHA or exact version, and was developed against the legacy package and an upstream fixed release (path-to-regexp 0.1.13, minimist 1.2.6, ini 1.3.6, ms 2.0.0), never against the rewrite. The rule is written down in [`.kiro/steering/tribunal-firewall.md`](.kiro/steering/tribunal-firewall.md) and enforced by `necro tribunal-gate` (a `PreTaskExec` hook that exits 2 if the active round is not pre-registered).

## Try it

```bash
git clone https://github.com/rmonsur/necronomicon && cd necronomicon
npm install && npm run demo          # 16 local checks, no network, about 30 s
```

Run one witness yourself (needs network to fetch the pinned upstream repos):

```bash
npm run build -w @necro/core -w @necro/cli && node scripts/build-dropins.mjs
node tribunal/run.mjs --witness W3 --target path-to-regexp --subject control   # Express 4.19.2 suite on upstream 0.1.13
```

`--subject rewrite` refuses to run unless the active round's pre-registration is committed.

Rank resurrection candidates from public advisories: `node packages/cli/dist/bin.js summon --limit 30`. In the [committed slate](tribunal/summon-slate.json) (384 packages from 517 advisories), `path-to-regexp@0.1.7` scores 96,842,070, which would place it 4th; the pool itself lists `path-to-regexp@0.1.12` 12th, because 0.1.12 is the most-downloaded affected version. `ms@0.7.1` ranks 18th. `semver@5.7.1` and `ini@1.3.5` score 0 because their main files read `process.env` and `process.platform`.

## Repository

| Path                  | What                                                                                                                |
| :-------------------- | :------------------------------------------------------------------------------------------------------------------ |
| `packages/core`       | `@necro/core`: AST hashing, drift gate, differential runner (W0), firewall, purity, receipts                        |
| `packages/cli`        | `necro init / record / gate / drift / supersede / transmute / receipt / summon / tribunal-gate`                     |
| `packages/mcp-server` | `necronomicon-mcp`: seven deterministic tools                                                                       |
| `tribunal/`           | witness runners W0 to W6, pinned targets, corpora, pre-registrations, matrix builder, notary, reusable `action.yml` |
| `apps/viewer`         | static Next.js viewer (GitHub Pages)                                                                                |
| `examples/*`          | legacy oracles (unmodified, licences kept), rewrites, drop-in packages                                              |
| `power/`              | Agent Plugins v1 power: `/exhume`, `/haunt`, `/transmute`, `/tribunal`                                              |
| `.kiro/`              | specs 01 to 12 + bugfix-01, steering, agents (`necro-adversary`, `necro-raiser`), hooks                             |

## Hosting

`.github/workflows/pages.yml` builds and deploys the viewer on every push. GitHub Pages must be switched on once by the repository owner (Settings → Pages → Source: GitHub Actions). Until then the deploy job fails with "Ensure GitHub Pages has been enabled" and the viewer runs locally with `npm run build -w viewer && node apps/viewer/scripts/serve-out.mjs`.

Honest limits, OSS disclosure and Kiro usage are in [`ABOUT.md`](ABOUT.md).
