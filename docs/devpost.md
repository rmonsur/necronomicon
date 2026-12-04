# Devpost submission text

Copy each section into the matching Devpost field. Every number here is measured and has a source in the repository. Sections marked **[you]** need the account owner.

## Project name

Necronomicon: The Tribunal

## Tagline (under 200 characters)

Kiro rewrites abandoned npm packages that have a known CVE. Seven witnesses it didn't write judge each rewrite, and every verdict is logged in Sigstore before they run.

## Links

- Live app (static, no login): <https://rmonsur.github.io/necronomicon/>
- Code: <https://github.com/rmonsur/necronomicon> (MIT)
- Kiro Crew app (separate repo, for the Best Kiro Crew App bonus): <https://github.com/rmonsur/necronomicon-crew> (MIT)

## Category and bonus prizes [you]

- Category: **Resurrection**.
- Best Kiro Crew App: eligible, because the rules ask for a separate repository from the same GitHub account (`necronomicon-crew`).
- Best Ghost of Kiroween Past, Best Startup and Best Student: pick only if you registered for Kiroween 2025, have a startup profile or are a student.

## Inspiration [you]

> Write one or two sentences in your own words about why this matters to you. An AI should not write this part.

## What it does

Our own 2,000 fast-check trials said the nth-check rewrite was equivalent to the original. css-select's test suite disagreed: it checks the function `nthCheck()` returns by identity, which input/output fuzzing cannot see, and 2 of its 155 tests failed. Kiro CLI fixed it unattended in a sandbox that could not read the judges, for 1.154 credits (harness 0.163, rewrite 0.991), and the same 155-test suite now passes. That was a repair round, so the fix was written knowing the witness.

Millions of projects still install npm packages that have a known CVE and no maintainer. Some owners are stuck: the fixed release is a breaking major version, or it doesn't exist. `nth-check@1.0.2` is a real example. It has a ReDoS advisory and 5.7 million downloads a week. The fix is 2.0.1, which `^1.0.2` cannot reach, and forcing it breaks css-select: its own 155 tests give 135 passes and 20 failures (`TypeError: getNCheck is not a function`). We measured that locally and CI run [47264220051](https://github.com/rmonsur/necronomicon/actions/runs/47264220051) reproduced it; the rerun commands are in `docs/evidence-register.md` (M1).

Not every vulnerable package is stuck. Express 4.19.2 passes all 1,286 of its tests on `path-to-regexp@0.1.13`, and optionator 0.8.3 passes all 147 on `word-wrap@1.2.5`. For those two, the answer is to use the official fix (M2, M3).

The Stuck List ran 10 such pairs in public CI (run [47264220051](https://github.com/rmonsur/necronomicon/actions/runs/47264220051)), with its predictions sealed in Rekor ([4243605708](https://search.sigstore.dev/?logIndex=4243605708)) before any pair ran. The official fix broke the dependent's own tests in 4 pairs, one of them only on Node 22.11, and passed them in 6. All 7 blind predictions held. Beyond the three pairs above, it checked seven more. Beyond `nth-check`, `html-minifier` 3.5.21 and `loader-utils` 0.2.17 are stuck on every Node version we know of. `d3-color` 1.4.1 is stuck only on Node 22.11: on Node 24 its official fix passes all 79 of the dependent's tests.

Necronomicon rewrites such a package as clean-room TypeScript that closes the CVE and keeps every other behaviour. Then it asks whether the rewrite is safe to drop in. The answer doesn't come from tests we wrote. It comes from seven witnesses:

| Witness          | Who wrote it                                                                                                                                    |
| :--------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- |
| W1 The Author    | the package's own test suite at the legacy tag (nth-check's is a single test script)                                                            |
| W2 The Healer    | the tests added by the CVE fix commit                                                                                                           |
| W3 The Strangers | the test suite of a real project that depends on the package (Express 1,286 tests, send 126, rc 3 test scripts, optionator 147, css-select 155) |
| W4 The World     | 267 real Express routes from 150 published packages                                                                                             |
| W5 The Attacker  | the published proof of concept, run verbatim, plus the `recheck` ReDoS analyzer                                                                 |
| W6 The Typesmith | DefinitelyTyped's type tests                                                                                                                    |
| W7 The Notary    | Sigstore: every prediction and every result is signed and logged in Rekor                                                                       |

One exception to "closes the CVE": the `word-wrap@1.2.3` row is behavioural evidence only. Its W2 is red for an unrelated reason (the fix's only test depends on an indent default that upstream reverted in 1.2.5), its W5 is N/A because the published proof of concept exploits nothing, and Snyk's advisory page says the vulnerable regex is not reachable as shipped.

The One Rule: Necronomicon writes the rewrite. It may not write, choose or tune anything that decides whether the rewrite passes. Every round commits its expected verdicts first, and a public GitHub Actions job logs them in Rekor before any witness runs.

Five public rounds have run. The blind rounds are 1, 3 and 5: 47 of 49, 61 of 63 and 69 of 70, 177 of 182 together. Rounds 2 and 4 are repair rounds.

- **Round 1 (blind):** 47 of 49 predictions held. The two misses were real bugs that our own 2,000 fast-check trials had missed, and the original authors' tests caught both.
- **Round 2 (repair, not blind):** the round 1 bugs were fixed. We say plainly that three of the cells that turned green were fixed by conforming to witnesses we had already seen.
- **Round 3 (blind and headless):** the verdicts for `word-wrap` and `nth-check` were logged in Rekor before either rewrite existed. Kiro CLI then wrote both rewrites, unattended, in workspaces that could not read the judges. 61 of 63 predictions held. The Tribunal found something no self-check could: css-select compares nth-check's result by identity with boolbase's shared `falseFunc`, and the rewrite returns its own. Two of css-select's 155 tests failed, and the cell stayed red.
- **Round 4 (repair, not blind):** the css-select finding became a locked scar, and Kiro CLI fixed it headless: 15 s and 0.163 credits for the adversary's harness, 55 s and 0.991 credits for the rewrite, 1.154 credits together. 63 of 63 predictions held, css-select passed 155 of 155, and `nth-check@1.0.2` is VERIFIED. We label it a repair round, because the fix was written knowing the witness.
- **Round 5 (blind and headless):** the target came from the Stuck List: `d3-color@1.4.1`, stuck on Node 22.11 because its only fix is ESM only. The agent wrote the judge-only commit and the pre-registration with the owner's written permission, outside the firewall hook that blocks its writes to the judges. The verdicts were logged in Rekor (index 4251676236, 11:22:15 UTC on Dec 4) before the rewrite existed. Kiro CLI 3.8.2 wrote the harness and the rewrite headless in 399 s for 7.796 credits. 69 of 70 predictions held. `d3-hcg`'s 24 tests pass on the rewrite, and the advisory's PoC takes 8.2 ms instead of 2,106 ms. The miss: d3-color's own suite checks that `hex` and `formatHex` are the same function, and the rewrite defines two, so 165 of 166 pass. W6 is red as predicted. The verdict is RED, and it stays on the board.

## How we built it with Kiro

Kiro wrote the code. These are the Kiro features we used and what each one did.

- **Specs (14 of them, `.kiro/specs/`):** every part started as requirements, a design and tasks. These include EARS requirements for each witness (spec 10), a bugfix spec for CVE-2020-7598, and spec 13 for the blind headless round. Spec 13 also records six permission probes we ran against Kiro CLI.
- **Steering (`.kiro/steering/`):** `tribunal-firewall.md` holds The One Rule and loads whenever a judge file is open (`fileMatch`). `code-hygiene.md` and `obsidian-grimoire.md` (the UI rules) load only for the files they govern.
- **Hooks (`.kiro/hooks/`):** a `PreTaskExec` hook runs `necro tribunal-gate`, which blocks a task while the active round is not pre-registered. `PostFileSave` records AST hashes of guarded symbols. Another hook runs `necro gate`, which exits 2 on a locked-scar breach.
- **Custom agents (`.kiro/agents/`):** `necro-adversary` writes self-check harnesses and can never read rewrite code. `necro-raiser` writes rewrites and can never read the judges. Both use Kiro CLI V3 `permissions.rules` allow-lists.
- **Issue to verdict to Kiro (`.github/ISSUE_TEMPLATE/stuck.yml`):** a "Stuck package" issue runs the census check with no AI and comments the verdict. On issue #18 it posted "STUCK: official fix breaks 20 of 155 dependent tests" 29 s after the issue opened. On `/kiro`, Kiro's agent read our steering, saw the pair was already covered (M1), and declined to touch rewrites or judges.
- **Kiro CLI, headless (`scripts/raise.mjs`):** round 3's harnesses and rewrites came from `kiro-cli chat --v3 --no-interactive`, with the local command sandbox blocking files outside the workspace and all network access. Round 3's four runs took 845 s and 9.335 credits, round 4's two repair runs took 70 s and 1.154 credits, and round 5's two runs (Kiro CLI 3.8.2) took 399 s and 7.796 credits, as reported by the CLI. Across the eight runs the cost was 0.163 to 4.05 credits each and 18.285 in total. Full stream-json logs are in `docs/raise/logs/`.
- **MCP (`packages/mcp-server`):** seven deterministic tools: `exhume_repo`, `mine_scars`, `check_drift`, `check_swarm`, `verify_transmutation`, `supersede_req`, `generate_receipt`.
- **Power (`power/`):** `/exhume`, `/haunt`, `/transmute` and `/tribunal` skills with the MCP server.
- **Skills (`.kiro/skills/`):** vendored writing skills (`unslop`, `technical-writing`), design skills (`impeccable`, Emil Kowalski's animation skills) and engineering skills (Matt Pocock's `code-review`). We applied them to the README, the viewer and a two-axis code review.
- **Kiro Crew (`necronomicon-crew`):** a separate repository, as the Best Kiro Crew App rules require. We installed it in a live Kiro Crew, where it runs as "Necronomicon Referee". On this repository it shows 13 bound contracts, 0 quarantined, 0 locked breaches, 0 cross-worker collisions, and four transmutation receipts (ini, jsonselect, ms, optimist), each VERIFIED_EQUIVALENT and VALID. On a separate project it shows 7 bound contracts. We did not stage a live collision there; that path is tested against real git worktrees.

## Challenges

- **Kiro CLI permissions did not work the way we first assumed.** In our probes, `deny` rules in an agent profile did not stop reads, and `--trust-tools` let an agent read files its profile denied. Only `allow` rules with `exclude`, and no trust flag, kept the adversary away from the rewrite code. The sandbox's `fsMode: block` stopped shell commands from reading the main checkout. We wrote this up in spec 13 rather than assume isolation.
- **Proving that a stranger's suite ran our code.** A drop-in reports the legacy version on purpose, so `package.json` can't tell you which one loaded. W3 now checks where every installed copy resolves, and runs a poison control: a package with the same name and version that throws on load. It broke 1,286 of 1,286 Express tests. Because the poison throws when it is loaded, that proves Express loads the rewrite. It does not prove that every test exercises it.
- **Staying honest when a round looks too good.** Round 2's 49 of 49 was a repair round, so the README leads with round 1 and labels round 2 as a repair.

## Accomplishments

- Three packages VERIFIED by every applicable external witness: `minimist@1.2.5`, `ini@1.3.5` and `nth-check@1.0.2`.
- The full loop, unattended: a stranger's test suite found a bug, the bug became a locked scar, and Kiro CLI fixed it for 1.154 credits (harness and rewrite together). Round 4 is a repair round, not a blind one.
- A blind round where the verdicts were logged in Rekor at 18:17:42 UTC on Dec 2 (index 4219452524), before the rewrites existed, and the rewrites came from an agent that could not see the judges.
- A second blind headless round on a package from our own census: `d3-color@1.4.1`, pre-registered in Rekor before the rewrite existed, 69 of 70 predictions held, and d3-hcg's 24 tests green on the rewrite. Its one miss is public too.
- Each red cell explained in public, with the evidence. One example is path-to-regexp W2: the CVE test compares the whole regex string, and the rewrite produces an equivalent regex in 0.1.7's layout.

## What we learned

- A self-written test harness agrees with a self-written rewrite. Every bug that mattered was found by someone else's tests: two by the original authors (round 1), one by css-select's authors (round 3) and one by d3-color's author (round 5).
- Pre-registering failures is useful. Round 3 predicted word-wrap's W2 cell would be red before the rewrite existed, because the fix's only test depends on a default that upstream later reverted.

## What's next

- Take the packages that official fixes leave stuck, starting with `nth-check`, from a one-off run to a repeatable check. `npm run haunt -- <github-url>` (spec 14) already does this for one project at a time, from the clone.
- The Tribunal is now a reusable GitHub Action: `uses: rmonsur/necronomicon/tribunal@v1` runs one witness per call against your own rewrite ([docs/github-action.md](https://github.com/rmonsur/necronomicon/blob/main/docs/github-action.md)). A GitHub Marketplace listing is not done: it needs an `action.yml` at the repository root, and the owner must accept the Marketplace Developer Agreement and tick "Publish this Action to the GitHub Marketplace" on a release.

## Built with

Kiro, Kiro CLI, TypeScript, Node.js, Next.js, React, fast-check, Sigstore cosign, Rekor, GitHub Actions, GitHub Pages, Playwright, Vitest, recheck, OSV, npm registry.

## Testing instructions

The live app needs no login and no API key: <https://rmonsur.github.io/necronomicon/>

1. The site opens on **Try Any npm Package** (Exhume). Enter `minimist@1.2.5` and press **Exhume**. The page fetches the package, its advisories and its main file, then runs the AST hasher and purity check in your browser.
2. Open **The Stuck List** (`/stuck/`): each row runs a dependent's own tests on the legacy version, on the official fix and on Necronomicon's rewrite. The page lists the 4 pairs where a rewrite was judged; the full census of 10 pairs is in `docs/stuck-list.md`. Every row comes from a public CI run and has a rerun command.
3. Open **The Tribunal**. It opens on **Round 3**, badged "the css-select catch". Press **Open nth-check · W3 The Strangers** to see the css-select finding, its pre-registered expectation and the public Actions log.
4. Open **Exploit Replay**, choose `nth-check@1.0.2` and press **Fire the PoC**. The legacy parser stalls on the advisory's input. In the Tribunal's run, the same PoC took 2,172 ms on legacy and 2.2 ms on the rewrite. Browser timings will differ.

To run it locally: `git clone https://github.com/rmonsur/necronomicon && cd necronomicon && npm install && npm run demo` (16 checks, no network).

## Pre-existing code disclosure

- `examples/*/legacy/src/` holds unmodified third-party packages, used only as reference oracles: path-to-regexp 0.1.7, minimist 1.2.5, ini 1.3.5, ms 0.7.1, JSONSelect 0.4.0, optimist 0.3.7, node-uuid 1.4.7, word-wrap 1.2.3, nth-check 1.0.2 and d3-color 1.4.1. Their licenses (MIT, ISC, BSD-2-Clause, BSD-3-Clause) are kept beside each copy. No rewrite imports them.
- The Tribunal downloads upstream test suites, dependents' suites and DefinitelyTyped files at pinned commits when it runs. It executes them and does not copy them into the repository.
- `.kiro/skills/` holds third-party Kiro skills, copied verbatim with their licenses (MIT, and Apache-2.0 for impeccable). Their sources are listed in `.kiro/skills/VENDORED.md`.
- Everything else was written during the submission period, starting with commit `7a7e67a` on Nov 29 2026.

## Demo video shot list (under 3 minutes) [you]

1. 0:00 to 0:20. Show the problem: nth-check 1.0.2 has a ReDoS advisory and 5.7 million weekly downloads, and its fix (2.x) no longer exports a function, so css-select 2.x cannot take it.
2. 0:20 to 0:45. Show The One Rule in `.kiro/steering/tribunal-firewall.md`, then the `PreTaskExec` hook in `.kiro/hooks/tribunal-preregister-gate.json`.
3. 0:45 to 1:20. Show spec 13 in `.kiro/specs/13-blind-round-3/`, then the Rekor entry for round 3's pre-registration. Say "logged before the rewrite existed".
4. 1:20 to 1:50. Show a terminal running `node scripts/raise.mjs raiser word-wrap` (or the recorded log), and the agent profile with its allow-list.
5. 1:50 to 2:30. Show the viewer: the round 3 matrix, the **Open nth-check · W3** guide, then Exploit Replay with nth-check.
6. 2:30 to 2:50. Show the honest red cell: the path-to-regexp regexes side by side in the README. Say "the only difference is where the slash sits".
7. 2:50 to 3:00. Show the GitHub repo, the `.kiro` folder and the MIT license.

Say "one dependent project per package" when the Strangers come up. Don't suggest the rewrites were tested against the whole npm ecosystem.
