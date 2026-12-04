# Tribunal GitHub Action

Check a replacement for a vulnerable dependency against tests its author did not write, before you ship it.

**Who it is for:** maintainers of old projects with many contributors, where a dependency has a known CVE and its official fix is a breaking major version. Someone proposes a patched fork or a rewrite, or asks to force the upgrade. Nobody on the team knows every behaviour the old package had.

**What you get:** each run of the action calls one witness. A witness is a test suite you did not write: the package's own tests, the tests that came with the CVE fix, the tests of real projects that depend on the package, the published exploit, or DefinitelyTyped's type tests. The action returns one verdict per witness (`PASS`, `RED`, `N/A`, `REFUSED` or `ERROR`) with the evidence in a JSON file. A reviewer reads verdicts instead of trusting the contributor's own tests. No AI model runs, and the action needs no API keys or secrets.

## Quick start

Try a witness on the upstream fixed release first. This needs only a `tribunal/targets.json` in your repository.

```yaml
name: tribunal
on: workflow_dispatch
permissions:
  contents: read
jobs:
  judge:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
          persist-credentials: false
      - id: judge
        uses: rmonsur/necronomicon/tribunal@v1
        with:
          witness: W3 # the dependents' own test suites
          target: my-package # an id in your tribunal/targets.json
          subject: control # the upstream fixed release
      - run: echo "verdict ${{ steps.judge.outputs.observed }}"
```

To judge your own replacement, set `subject: rewrite`. That also needs the rewrite and a committed pre-registration (requirements 2 and 3 below).

## What your repository needs

1. **`tribunal/targets.json`** with an entry for the package: its `id`, the `legacy` version, the `control` (fixed) version, and one block per witness that names a repository and a full commit SHA. Copy an entry from [this repository's file](targets.json) and change the pins.
2. **For `subject: rewrite`, the rewrite** in `examples/<example>/`: `legacy/package.upstream.json`, one `modern/src/<name>.ts`, and `modern/dropin.cjs`.
3. **For `subject: rewrite`, a committed `tribunal/rounds/round-N/preregister.json`** with your expected verdicts, plus copies of `tribunal/` and `scripts/build-dropins.mjs` from the tag you pin. The action refuses to judge a rewrite if the pre-registration is missing or the judge files changed after it.
4. **A full git history** (`fetch-depth: 0`) and an **Ubuntu runner**.

## Inputs and output

| Input     | Default              | Meaning                                                                                    |
| :-------- | :------------------- | :----------------------------------------------------------------------------------------- |
| `witness` | required             | `W1` own tests, `W2` CVE-fix tests, `W3` dependents, `W4` corpus, `W5` exploit, `W6` types |
| `target`  | required             | An `id` in `tribunal/targets.json`                                                         |
| `subject` | `rewrite`            | `rewrite`, `legacy` or `control`                                                           |
| `round`   | `1`                  | Round whose pre-registration must hold (`subject: rewrite` only)                           |
| `out`     | `tribunal-cell.json` | Where the cell JSON is written                                                             |
| `root`    | `github.workspace`   | Your checkout, if it is in a subdirectory                                                  |

The output `observed` is the verdict. The action does not fail the job on `RED`; add a step that checks `observed` if you want it to.

## Safety

- Pin `@v1` or, better, a full commit SHA.
- The action runs third-party test suites from the repositories pinned in your `targets.json`. Give the job read-only permissions and no secrets. Do not run it on pull requests from forks with `pull_request_target`.

Full reference (every witness, every verdict, a matrix workflow): [docs/github-action.md](../docs/github-action.md). Release notes: [v1.0.0](https://github.com/rmonsur/necronomicon/releases/tag/v1.0.0).
