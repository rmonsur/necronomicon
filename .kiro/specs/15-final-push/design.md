# Design: Final push

## Lanes

| Lane | Branch | Exclusive write scope | Must never touch |
| :--- | :----- | :-------------------- | :--------------- |
| A | `swarm/p0-evidence-copy` | `README.md`, `ABOUT.md`, `docs/devpost.md`, viewer hero copy and default round (the viewer lines only; Lane C owns the rest of `apps/viewer`) | `tribunal-log`, `examples/*/dropin/`, `tribunal/rounds/` |
| B | `swarm/t1-stuck-census` | `tribunal/census/**`, `.github/workflows/stuck-list.yml`, `docs/stuck-list.md`, `apps/viewer/public/stuck-list.json` | `examples/*/modern/`, `examples/*/dropin/` |
| C | `swarm/p1-grimoire-ui` | `apps/viewer/**` | `tribunal/**`, `.github/**`, `packages/**` |
| D | `swarm/p2-haunt-cli` | `packages/cli/**`, `haunt` script in root `package.json`, `docs/haunt-runs/**` | `tribunal/**`, `apps/viewer/**` |
| E | `swarm/p3-t2-guard-issue` | `.kiro/hooks/**`, `.github/ISSUE_TEMPLATE/stuck.yml`, `.github/workflows/stuck-intake.yml`, hook tests | `examples/*/modern/`, `tribunal-log` |
| F | per-package workspaces from `scripts/raise.mjs` | `examples/<new-stuck-pkg>/**` | `tribunal/**`, `.github/**` |

Overlap to resolve first: Lane A and Lane C both edit viewer files (hero copy, default round). Lane A edits only `apps/viewer/src/app/page.tsx` for the default round and the hero string; Lane C starts after Lane A merges, or rebases onto it. Lane B writes `apps/viewer/public/stuck-list.json`, which Lane C reads: C builds against the JSON schema in `docs/stuck-list.md`, with a three-row fixture of M1 to M3 labelled "local", until B's file lands.

Merge order: A, then B (human, owner identity), then C, D, E in any order, then F. Rewrites (F) and judges (B, E) are separate pull requests.

## Census (Lane B)

1. **Candidates.** Input: the SUMMON advisory set (517 advisories, 384 packages in the register's source; recount from the committed slate and print the real figure). Filters, each with a printed count: severity high or critical; first patched major greater than the vulnerable range's major; vulnerable version weekly downloads above a stated threshold; at least one dependent that pins the vulnerable range.
2. **Dependents.** Top dependents by `npm view`, checked at their release tag: tests run headless in under 3 minutes, baseline green on legacy. Exclusions are logged with a reason from a closed list (`flaky`, `not-headless`, `missing-build-tool`, `baseline-red`, `over-3-min`).
3. **Pre-registration.** `tribunal/census/preregister.json`: one expected outcome per pair (`official-fix-breaks` or `official-fix-passes`), the SHA-256 of the census scripts, and the pinned dependent tags. Signed keyless with cosign in Rekor by the workflow, as `tribunal.yml` does for rounds. The run job refuses to start until the signed bundle exists.
4. **Run.** One matrix job per pair. Reuse the W3 machinery with `subject = official fix`: install the dependent at its tag, record the baseline on legacy, install the fix, record the result and the first error. No LLM, no Kiro credits.
5. **Publish.** Results append to `tribunal-log` under `census/`. `docs/stuck-list.md` and `stuck-list.json` are generated from them, never hand-written. Each row carries its rerun command.

`stuck-list.json` row shape (the Lane C contract):

```json
{
  "id": "M1",
  "package": "nth-check",
  "legacy": "1.0.2",
  "officialFix": "2.0.1",
  "dependent": { "name": "css-select", "tag": "v2.1.0", "tests": 155 },
  "legacyPass": 155,
  "officialPass": 135,
  "officialFail": 20,
  "firstError": "TypeError: getNCheck is not a function",
  "weeklyDownloads": 5720000,
  "verdict": "STUCK",
  "necronomicon": { "pass": 155, "round": 4 },
  "predictionHeld": true,
  "rerun": "git clone ...",
  "source": "local | ci:<run-id>"
}
```

## Round 5 (Lane F)

Follows spec 13's order of events, each step its own commit: judge-only commit (new `targets.json` entries, validated on legacy and control only) -> pre-registration commit and Rekor entry -> headless adversary -> headless raiser -> judge-request commit. Budget guard in `scripts/raise.mjs` flags: abort any single run above 5 credits, stop the batch at 50. Fallback if the census has no stuck pure candidate besides `nth-check` (already round 3 and 4): publish `docs/tribunal-round-5.md` saying so (R15.10).

## Viewer (Lane C)

Surfaces, in priority order. Cut from the bottom if time runs out; the first four carry the demo.

| # | Surface | Notes |
| :- | :------ | :---- |
| 0 | Stuck List (landing tab) | Rows from `stuck-list.json`. Official-fix red count beside Necronomicon green count on the same dependent's tests. "Use official fix" rows shown plainly. Copyable rerun command. |
| 2 | Exploit Replay | Empty state, freeze, 250 ms `curse-shake`, then "THE CURSE LANDED (<measured> ms)" and the rewrite's seal "CURSE BROKEN (<measured> ms)". Live runs show live numbers; the 2,054 and 1.8 ms figures appear only as the Tribunal's recorded run (R11). |
| 3 | Tribunal matrix | Verdict readable face-up. Click flips the card to evidence, CI log and Rekor links. Keyboard operable. |
| 4 | Round switcher | Default Round 3, badged "the css-select catch". Repair rounds visibly labelled. |
| 1 | Ghost Guide | One register-backed line per context (lines in `necronomicon-final-tasks.md` 5.2). Dismissible. Docks as a bar under 640 px. Never overlaps controls. |
| 5 | Notary panel | "Sealed 18:17:42 UTC, before the rewrite existed" for round 3 (R2) plus the Rekor link. |
| 6 to 10 | Tombstone input, prover rings, buttons, tab underline, hero light and footer fog | Decorative. `pointer-events: none` on overlays. |

Guardrails: `prefers-reduced-motion: reduce` disables shakes, flicker, float and fog. Data text contrast at least WCAG AA. One display serif (`Cinzel`), `Inter` for UI, `JetBrains Mono` for forensics. Credit each adapted CodePen in `ABOUT.md`; do not adapt one without a licence you can name. Follow `obsidian-grimoire.md`.

### Playwright gates

Baseline: the count in `apps/viewer/e2e/viewer.spec.ts` at branch start (10 `test(` blocks on Dec 3; the source plan said 16, so count again and record the real figure). Add at least four: Stuck List is the landing tab and shows M1 to M3; Ghost Guide renders, dismisses and has no bounding-box overlap with interactive controls at 390 px and 1440 px; Tribunal defaults to Round 3; Exploit Replay runs and renders timings.

## Copy (Lane A)

- Header line: "Built from an empty repository during Kiroween 2026. Every number below is backed by a public GitHub Actions log, a Sigstore Rekor timestamp, or a copy-paste rerun command."
- Lights-out sentence: "Necronomicon finds the npm security fixes that break the code depending on them, the reason millions of installs stay vulnerable, and uses Kiro to rebuild those packages so the fix lands without breaking anything, judged by the dependents' own tests."
- 29-second pitch: the three paragraphs in `necronomicon-final-tasks.md` 2.2. After the census lands, one sentence is added with its real N and K. Not before.
- Proof line for README and video: "Why should you believe a single number here? You don't have to. Every prediction was sealed in Sigstore Rekor before Kiro wrote a line of code, every cell opens the public GitHub Actions log, and every Stuck List row has a rerun command." Keep this sentence true: for the census rows it holds only once Lane B's pre-registration exists.
- Crew claims: governed by decision D1 in the checklist.
- Cut-list sweep: grep each phrase in the register's section 5 across README, ABOUT, `docs/devpost.md`, `apps/viewer/src` (excluding `generated/`) and fix hits. Known hits on Dec 3: `CVE-2020-7598` appears legitimately for `optimist` (its own CVE), not for `minimist`; leave it.

## Hook firewall (Lane E, P3)

`.kiro/steering/kiro-schemas.md` lists `PostFileSave` and `PreTaskExec` as the verified v1 triggers. `PreToolUse` is not verified in this repository. Task E1 is to confirm it (Kiro docs or a probe) and record the result in `kiro-schemas.md`. If it does not exist, use the nearest verified trigger and say so in the PR, and do not describe it as a "PreToolUse hook" in public text. The hook script is a plain Node file that reads the session JSON from stdin, matches the path against `tribunal/**`, `.github/**` and the frozen list, and exits 2.

## Issue flow (Lane E, T2)

`stuck.yml` fields: `package`, `version`, `advisory`, optional `dependent`. The intake workflow reads the issue body as data (never interpolated into shell; pass through `env`, validate against `^[a-z0-9@/._-]+$`), runs the census check for the pair, and comments. The `/kiro` handoff is the already proven flow (R14). `protected-paths` flags any agent edit to `tribunal/` or `.github/`; a human merges.

## Time budget

| Window (UTC+6) | Machines | Human |
| :------------- | :------- | :---- |
| Thu 22:00 to Fri 00:00 | Lane A; Lane B candidate filter and M1 to M3 pre-registration | D1, H2, H3 |
| Fri 00:00 to 08:00 | Lane B overnight expansion; Lanes C, D, E | Merge A, then C, D, E as they land |
| Fri 08:00 to 20:00 | Lane E issue run; copy sync (Lane F: round 5 ran on d3-color, see `docs/tribunal-round-5.md`) | E4 issue run, Crew screenshot, shot list, script dry run, record clips |
| Fri 20:00 | **Freeze** (moved from 19:00 by the owner; earlier from 14:00) | Finish recording |
| Fri 20:00 to 21:00 | Sync `docs/stuck-list.md`, `docs/tribunal-round-5.md`, README, ABOUT; Playwright green | Edit video, upload, write Devpost, blog, post |
| Fri 20:00 to 22:00 | none | Incognito link audit, submit |
