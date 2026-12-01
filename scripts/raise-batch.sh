#!/usr/bin/env bash
# Headless RAISE (spec 11): resurrect targets unattended with Kiro CLI, one git worktree each.
#
#   scripts/raise-batch.sh [--dry-run] [--parallel N] [--minutes M] [--attempts A] <cap>:<pkg>@<ver>:<harness>:<advisory-url> ...
#
# Example:
#   scripts/raise-batch.sh semver-resurrected:semver@5.7.1:semver:https://github.com/advisories/GHSA-c2qf-rxjj-qqgw
#
# Caps: wall-clock minutes per attempt (default 25) and attempts per target (default 2). Kiro CLI
# 2.5.1 has no credit-cap flag, so credits are recorded only if the CLI prints them (R11.5).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DRY=0
PARALLEL=2
MINUTES=25
ATTEMPTS=2
TARGETS=()
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY=1 ;;
    --parallel) PARALLEL="$2"; shift ;;
    --minutes) MINUTES="$2"; shift ;;
    --attempts) ATTEMPTS="$2"; shift ;;
    *) TARGETS+=("$1") ;;
  esac
  shift
done
[ ${#TARGETS[@]} -gt 0 ] || { echo "usage: $0 [--dry-run] <cap>:<pkg>@<ver>:<harness>:<advisory-url> ..." >&2; exit 1; }

run() {
  if [ "$DRY" = 1 ]; then echo "DRY  $(printf '%q ' "$@")"; else "$@"; fi
}

# R11.1: refuse to start without a logged-in Kiro CLI (dry runs only print).
if [ "$DRY" = 0 ]; then
  if ! kiro-cli whoami 2>&1 | grep -qv "Not logged in"; then
    echo "kiro-cli is not logged in. Run: kiro-cli login" >&2
    exit 1
  fi
fi

TELEMETRY="$ROOT/tribunal/raise-telemetry.json"
[ -f "$TELEMETRY" ] || echo '{"records":[]}' > "$TELEMETRY"

record() {
  # target attempt started wall exit w0 credits notes
  node -e '
    const fs = require("fs");
    const [file, target, attempt, startedAt, wall, code, w0, credits, notes] = process.argv.slice(1);
    const t = JSON.parse(fs.readFileSync(file, "utf8"));
    t.records.push({ target, attempt: Number(attempt), startedAt, wallSeconds: Number(wall), exitCode: Number(code),
      w0, creditsReported: credits === "" ? null : Number(credits), notes });
    fs.writeFileSync(file, JSON.stringify(t, null, 2) + "\n");
  ' "$TELEMETRY" "$@"
}

raise_one() {
  IFS=: read -r CAP SPEC HARNESS ADVISORY_SCHEME ADVISORY_REST <<< "$1"
  local ADVISORY="${ADVISORY_SCHEME}:${ADVISORY_REST}"
  local PKG="${SPEC%@*}" VERSION="${SPEC##*@}" NAME
  NAME="$(echo "$PKG" | tr -c 'a-zA-Z0-9-\n' '-')"
  local WT="$ROOT/tribunal/worktrees/$CAP"
  run git -C "$ROOT" worktree add -B "raise/$CAP" "$WT" HEAD
  local PROMPT
  PROMPT="$(sed -e "s|{{PACKAGE}}|$PKG|g; s|{{VERSION}}|$VERSION|g; s|{{CAP}}|$CAP|g; s|{{NAME}}|$NAME|g; s|{{HARNESS}}|$HARNESS|g; s|{{ADVISORY_URL}}|$ADVISORY|g" "$ROOT/tribunal/raise-prompt.md")"
  for attempt in $(seq 1 "$ATTEMPTS"); do
    local started wall code w0 out credits
    started="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    local t0=$SECONDS
    set +e
    if [ "$DRY" = 1 ]; then
      run timeout "${MINUTES}m" kiro-cli chat --no-interactive --agent necro-raiser --trust-tools fs_read,fs_write,execute_bash "<prompt for $CAP>"
      code=0; out=""
    else
      out="$(cd "$WT" && timeout "${MINUTES}m" kiro-cli chat --no-interactive --agent necro-raiser --trust-tools fs_read,fs_write,execute_bash "$PROMPT" 2>&1)"
      code=$?
    fi
    set -e
    wall=$((SECONDS - t0))
    credits="$(echo "$out" | grep -Eio 'credits?[^0-9]{0,12}[0-9]+(\.[0-9]+)?' | grep -Eo '[0-9]+(\.[0-9]+)?' | tail -1 || true)"
    if [ "$DRY" = 1 ]; then
      run node "$WT/packages/cli/dist/bin.js" transmute "$CAP" --root "$WT"
      w0="NOT_RUN"
    else
      w0="$(cd "$WT" && node packages/cli/dist/bin.js transmute "$CAP" --json 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).verdict)}catch{console.log("NOT_RUN")}})')"
    fi
    [ "$DRY" = 1 ] || record "$CAP" "$attempt" "$started" "$wall" "$code" "$w0" "$credits" "timeout ${MINUTES}m"
    [ "$w0" = "VERIFIED_EQUIVALENT" ] && break
  done
}

export -f raise_one run record
export ROOT DRY MINUTES ATTEMPTS TELEMETRY
printf '%s\n' "${TARGETS[@]}" | xargs -P "$PARALLEL" -I{} bash -c 'raise_one "$@"' _ {}

# After the batch: the Crew referee checks the worktrees for cross-worker collisions.
run node "$ROOT/packages/cli/dist/bin.js" drift --summary --root "$ROOT"
