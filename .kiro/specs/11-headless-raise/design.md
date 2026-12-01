# Design: Headless RAISE (Design-First)

Goal: resurrect targets unattended with Kiro CLI, one git worktree per target, with hard caps, and record honest telemetry.

## Facts that shape the design

- Kiro CLI on the build machine is 2.5.1 (not 3.0) and must be logged in by the user (`kiro-cli login`). The script refuses to start otherwise.
- Kiro CLI 2.5.1 supports `kiro-cli chat --no-interactive --agent <name> --trust-tools <list> "<prompt>"`. There is no credit cap flag, so the cap is wall-clock time (`timeout`) per attempt plus a maximum number of attempts.

## Flow

```
scripts/raise-batch.sh <target...>
  for each target (in parallel, max 2):
    git worktree add tribunal/worktrees/<target> -b raise/<target>
    kiro-cli chat --no-interactive --agent necro-raiser --trust-tools fs_read,fs_write,execute_bash \
        "<prompt from tribunal/raise-prompt.md with the target substituted>"   (timeout per attempt)
    necro transmute <target> inside the worktree (W0)
    append a telemetry record
  necronomicon-crew referee checks the worktrees for collisions
```

`necro-adversary` runs as its own `kiro-cli chat --agent necro-adversary` process, so its `deniedPaths` apply to a separate process.

## Telemetry record

```json
{ "target": "...", "attempt": 1, "startedAt": "...", "wallSeconds": 0, "exitCode": 0,
  "w0": "VERIFIED_EQUIVALENT|FAILED|REFUSED|NOT_RUN", "creditsReported": null, "notes": "" }
```

`creditsReported` stays `null` unless the CLI prints a usage figure. Never estimate it.
