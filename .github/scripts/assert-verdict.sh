#!/usr/bin/env bash
# Used by action-selftest.yml. Fails unless the action's verdict ($1) is a known value, equals
# the verdict in the direct run's cell file ($2), and equals $EXPECTED.
#   assert-verdict.sh <observed> <direct-cell.json>
set -euo pipefail
observed="$1"
direct=$(node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).observed)' "$2")
case "$observed" in
  PASS | RED | N/A | REFUSED | ERROR) ;;
  *) echo "::error::unknown verdict from the action: '$observed'" >&2; exit 1 ;;
esac
[[ "$observed" == "$direct" ]] || { echo "::error::action says $observed, direct run says $direct" >&2; exit 1; }
[[ "$observed" == "${EXPECTED:?}" ]] || { echo "::error::action says $observed, expected $EXPECTED" >&2; exit 1; }
echo "action: $observed, direct run: $direct, expected: $EXPECTED"
