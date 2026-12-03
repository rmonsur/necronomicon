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

Our own 2,000 fast-check trials said the nth-check rewrite was equivalent to the original. css-select's test suite disagreed: it checks the function `nthCheck()` returns by identity, which input/output fuzzing cannot see, and 2 of its 155 tests failed. Kiro CLI fixed it unattended for 0.991 credits, in a sandbox that could not read the judges, and the same 155-test suite now passes.

Millions of projects still install npm packages that have a known CVE and no maintainer. Their owners are stuck: the fixed release is a breaking major version, or it doesn't exist. `nth-check@1.0.2` is a real example. It has a ReDoS advisory and 5.7 million downloads a week, because css-select pins `^1.0.2` and nth-check 2.x no longer exports a function.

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

Four public rounds have run:

- **Round 1 (blind):** 47 of 49 predictions held. The two misses were real bugs that our own 2,000 fast-check trials had missed, and the original authors' tests caught both.
- **Round 2 (repair):** the round 1 bugs were fixed. We say plainly that three of the cells that turned green were fixed by conforming to witnesses we had already seen.
- **Round 3 (blind and headless):** the verdicts for `word-wrap` and `nth-check` were logged in Rekor before either rewrite existed. Kiro CLI then wrote both rewrites, unattended, in workspaces that could not read the judges. 61 of 63 predictions held. The Tribunal found something no self-check could: css-select compares nth-check's result by identity with boolbase's shared `falseFunc`, and the rewrite returns its own. Two of css-select's 155 tests failed, and the cell stayed red.
- **Round 4 (repair):** the css-select finding became a locked scar, and Kiro CLI fixed it headless in 55 s for 0.991 credits. 63 of 63 predictions held, css-select passed 155 of 155, and `nth-check@1.0.2` is VERIFIED. We label it a repair round, because the fix was written knowing the witness.

## How we built it with Kiro

Kiro wrote the code. These are the Kiro features we used and what each one did.

- **Specs (14 of them, `.kiro/specs/`):** every part started as requirements, a design and tasks. These include EARS requirements for each witness (spec 10), a bugfix spec for CVE-2020-7598, and spec 13 for the blind headless round. Spec 13 also records six permission probes we ran against Kiro CLI.
- **Steering (`.kiro/steering/`):** `tribunal-firewall.md` holds The One Rule and loads whenever a judge file is open (`fileMatch`). `code-hygiene.md` and `obsidian-grimoire.md` (the UI rules) load only for the files they govern.
- **Hooks (`.kiro/hooks/`):** a `PreTaskExec` hook runs `necro tribunal-gate`, which blocks a task while the active round is not pre-registered. `PostFileSave` records AST hashes of guarded symbols. Another hook runs `necro gate`, which exits 2 on a locked-scar breach.
- **Custom agents (`.kiro/agents/`):** `necro-adversary` writes self-check harnesses and can never read rewrite code. `necro-raiser` writes rewrites and can never read the judges. Both use Kiro CLI V3 `permissions.rules` allow-lists.
- **Kiro CLI, headless (`scripts/raise.mjs`):** round 3's harnesses and rewrites came from `kiro-cli chat --v3 --no-interactive`, with the local command sandbox blocking files outside the workspace and all network access. Round 3's four runs took 845 s and 9.335 credits, and round 4's two repair runs took 70 s and 1.154 credits, as reported by the CLI. Full stream-json logs are in `docs/raise/logs/`.
- **MCP (`packages/mcp-server`):** seven deterministic tools: `exhume_repo`, `mine_scars`, `check_drift`, `check_swarm`, `verify_transmutation`, `supersede_req`, `generate_receipt`.
- **Power (`power/`):** `/exhume`, `/haunt`, `/transmute` and `/tribunal` skills with the MCP server.
- **Skills (`.kiro/skills/`):** vendored writing skills (`unslop`, `technical-writing`), design skills (`impeccable`, Emil Kowalski's animation skills) and engineering skills (Matt Pocock's `code-review`). We applied them to the README, the viewer and a two-axis code review.
- **Kiro Crew (`necronomicon-crew`):** a referee app for parallel workers. It shows bound contracts, quarantined clauses, locked-scar breaches and cross-worker collisions, with both workers' AST symbol hashes.

## Challenges

- **Kiro CLI permissions did not work the way we first assumed.** In our probes, `deny` rules in an agent profile did not stop reads, and `--trust-tools` let an agent read files its profile denied. Only `allow` rules with `exclude`, and no trust flag, kept the adversary away from the rewrite code. The sandbox's `fsMode: block` stopped shell commands from reading the main checkout. We wrote this up in spec 13 rather than assume isolation.
- **Proving that a stranger's suite ran our code.** A drop-in reports the legacy version on purpose, so `package.json` can't tell you which one loaded. W3 now checks where every installed copy resolves, and runs a poison control: a package with the same name and version that throws on load. It broke 1,286 of 1,286 Express tests. Because the poison throws when it is loaded, that proves Express loads the rewrite. It does not prove that every test exercises it.
- **Staying honest when a round looks too good.** Round 2's 49 of 49 was a repair round, so the README leads with round 1 and labels round 2 as a repair.

## Accomplishments

- Three packages VERIFIED by every applicable external witness: `minimist@1.2.5`, `ini@1.3.5` and `nth-check@1.0.2`.
- The full loop, unattended: a stranger's test suite found a bug, the bug became a locked scar, and Kiro CLI fixed it for 1.154 credits (harness and rewrite together).
- A blind round where the verdicts were logged in Rekor 7.5 hours before the rewrites were committed, and the rewrites came from an agent that could not see the judges.
- Each red cell explained in public, with the evidence. One example is path-to-regexp W2: the CVE test compares the whole regex string, and the rewrite produces an equivalent regex in 0.1.7's layout.

## What we learned

- A self-written test harness agrees with a self-written rewrite. Every bug that mattered was found by someone else's tests: two by the original authors (round 1) and one by css-select's authors (round 3).
- Pre-registering failures is useful. Round 3 predicted word-wrap's W2 cell would be red before the rewrite existed, because the fix's only test depends on a default that upstream later reverted.

## What's next

- Publish the drop-ins with npm `--provenance`.
- Offer `tribunal/action.yml` as a reusable GitHub Action, so anyone can judge their own rewrite with the same witnesses.

## Built with

Kiro, Kiro CLI, Kiro Crew, TypeScript, Node.js, Next.js, React, fast-check, Sigstore cosign, Rekor, GitHub Actions, GitHub Pages, Playwright, Vitest, recheck, OSV, npm registry.

## Testing instructions

The live app needs no login and no API key: <https://rmonsur.github.io/necronomicon/>

1. Open **The Tribunal** and choose **Round 3**. Press **Open nth-check · W3 The Strangers** to see the css-select finding, its pre-registered expectation and the public Actions log.
2. Open **Exploit Replay**, choose `nth-check@1.0.2` and press **Fire the PoC**. The legacy parser stalls on the advisory's input. In the Tribunal's run, the same PoC took 2,172 ms on legacy and 2.2 ms on the rewrite. Browser timings will differ.
3. Open **Try Any npm Package** and enter `minimist@1.2.5`. The page fetches the package, its advisories and its main file, then runs the AST hasher and purity check in your browser.

To run it locally: `git clone https://github.com/rmonsur/necronomicon && cd necronomicon && npm install && npm run demo` (16 checks, no network).

## Pre-existing code disclosure

- `examples/*/legacy/src/` holds unmodified third-party packages, used only as reference oracles: path-to-regexp 0.1.7, minimist 1.2.5, ini 1.3.5, ms 0.7.1, JSONSelect 0.4.0, optimist 0.3.7, node-uuid 1.4.7, word-wrap 1.2.3 and nth-check 1.0.2. Their licenses (MIT, ISC, BSD-2-Clause) are kept beside each copy. No rewrite imports them.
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
