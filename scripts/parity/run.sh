#!/usr/bin/env bash
# Run the parity check (spec 000118): bundle the TypeScript, then compare the app with spezi.
# Usage: scripts/parity/run.sh [compare options], for example --only <fixture> or --no-repos.
# It needs node 22, nix, git and `npm ci` in frontend/.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
node "$root/scripts/parity/build.mjs" "$out" ${PARITY_CHECK_MODULE:+--check-module "$PARITY_CHECK_MODULE"}
PARITY_ROOT="$root" node "$out/compare.cjs" "$@"
