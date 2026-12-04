# Use the Tribunal in your own repository

`rmonsur/necronomicon/tribunal` is a composite GitHub Action. Each call runs one Tribunal witness for one target and writes one cell: a JSON file with the verdict and its evidence. It is plain Node.js. It calls no AI model and needs no API keys or secrets. Its network use is `git fetch` of commits pinned in `tribunal/targets.json` and `npm install` of pinned versions.

```yaml
- uses: rmonsur/necronomicon/tribunal@v1
  id: judge
  with:
    witness: W1
    target: ms
    subject: control
```

The judge code (`tribunal/run.mjs`, `tribunal/witnesses/`, `tribunal/lib/`, `scripts/build-dropins.mjs`) comes from the action's checkout at the ref you pin. The configuration and the code under test come from your checkout.

## Witnesses

| Witness | Runs                                                                                                                       |
| :------ | :------------------------------------------------------------------------------------------------------------------------- |
| W1      | The package's own test suite at the pinned legacy tag                                                                      |
| W2      | The tests added by the upstream CVE fix commit                                                                             |
| W3      | The test suites of pinned dependent projects                                                                               |
| W4      | A committed real-world input corpus, through a driver from `tribunal/lib/drivers.mjs`                                      |
| W5      | Published proofs of concept for the advisory                                                                               |
| W6      | DefinitelyTyped's test file for the package, compiled against the subject's type declarations                              |
| W0      | Necronomicon's own differential harness. It needs `packages/core/dist` in your checkout, so use it only in this repository |

W1, W3 and W4 pass when the subject gives the same results as the legacy release. W2 and W5 pass when the fix's tests or the proofs of concept fail on legacy and pass on the subject. W6 passes when the test file compiles with zero errors. A witness with no configuration for a target returns `N/A` with the reason from the target's `na` field.

## What your repository needs

1. `tribunal/targets.json` with an entry for the target. Copy the shape of an entry in [this repository's file](../tribunal/targets.json): `id`, `legacy`, `control` and one block per witness, each with a repository URL and a full commit SHA.
2. For `subject: rewrite`, the rewrite in `examples/<example>/`, where `<example>` is the target's `example` field:
   - `legacy/package.upstream.json`, the legacy `package.json`
   - `modern/src/<name>.ts`, exactly one file
   - `modern/dropin.cjs`, and optionally `modern/dropin.d.ts`
3. For `subject: rewrite`, a committed and unmodified `tribunal/rounds/round-N/preregister.json`, plus `tribunal/preregister.mjs` and the judge files it hashes. The pre-registration check runs your copy of `preregister.mjs` against your files. Copy `tribunal/` and `scripts/build-dropins.mjs` from the tag you pin, so the hashes describe the code that runs.
4. For W4, the corpus file named in the target's `w4.corpus`.
5. A checkout with full history (`fetch-depth: 0`). The pre-registration check reads `git log`.
6. An Ubuntu runner. The witnesses use `bash`, `git`, `tar` and `npm`.

`subject: legacy` and `subject: control` need only item 1. Use them to try a witness before you pre-register a round.

## Inputs

| Input          | Default              | Meaning                                                                                    |
| :------------- | :------------------- | :----------------------------------------------------------------------------------------- |
| `witness`      | required             | `W0` to `W6`                                                                               |
| `target`       | required             | Target `id` in `tribunal/targets.json`                                                     |
| `subject`      | `rewrite`            | `rewrite`, `legacy` or `control` (the upstream fixed release)                              |
| `round`        | `1`                  | Round number. `subject: rewrite` refuses to run unless this round's pre-registration holds |
| `out`          | `tribunal-cell.json` | Path of the cell JSON, relative to the job's working directory. No `..`                    |
| `root`         | `github.workspace`   | Your checkout, if you checked it out to a subdirectory                                     |
| `node-version` | `22`                 | Node.js version for `actions/setup-node`. Set it to an empty string to keep the runner's   |

The action rejects any input that does not match a strict pattern, before it runs anything.

## Output

`observed` is the verdict:

| Verdict   | Meaning                                                                                      |
| :-------- | :------------------------------------------------------------------------------------------- |
| `PASS`    | The witness's pass condition holds (see [Witnesses](#witnesses))                             |
| `RED`     | The pass condition fails. The cell's `detail` shows where                                    |
| `N/A`     | The witness does not apply to this target                                                    |
| `REFUSED` | W0 only: the legacy code is impure, so Necronomicon does not rewrite it                      |
| `ERROR`   | The witness could not finish, for example a failed fetch. The cell's `detail.error` says why |

The action does not fail the job on `RED` or `ERROR`. Add a step that checks `observed` if you want it to.

## Example workflow

```yaml
name: tribunal
on:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  witness:
    runs-on: ubuntu-latest
    timeout-minutes: 45
    strategy:
      fail-fast: false
      matrix:
        witness: [W1, W2, W3, W5, W6]
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
          persist-credentials: false
      - id: judge
        uses: rmonsur/necronomicon/tribunal@v1 # or a full commit SHA
        with:
          witness: ${{ matrix.witness }}
          target: my-package
          round: "1"
          subject: rewrite
          out: cells/${{ matrix.witness }}.json
      - uses: actions/upload-artifact@v4
        with:
          name: cell-${{ matrix.witness }}
          path: cells/
      - name: Fail on RED or ERROR
        env:
          OBSERVED: ${{ steps.judge.outputs.observed }}
        run: |
          echo "verdict: $OBSERVED"
          [[ "$OBSERVED" == PASS || "$OBSERVED" == N/A ]]
```

This repository's [`action-selftest.yml`](../.github/workflows/action-selftest.yml) runs W1 for `ms` with `subject: control` through the action whenever `tribunal/action.yml` changes, and checks the verdict against a direct `tribunal/run.mjs` run.

## Security

- Pin the action to a tag or, better, a full commit SHA. A moved tag changes the judge code that runs in your job.
- The action runs third-party code: the test suites and dependent projects pinned in your `targets.json`, and their npm dependencies. Give the job read-only permissions and no secrets.
- Run it on pull requests from forks only with care. A fork can change `targets.json` to point at any repository, and the action will run that repository's tests. Prefer `workflow_dispatch`, or `pull_request` with read-only permissions. Never use `pull_request_target` with a checkout of the pull request's head.
- The action installs its own root dependencies with `npm ci --ignore-scripts` from its `package-lock.json`, in its own checkout.
