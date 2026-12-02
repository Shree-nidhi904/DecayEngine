#!/usr/bin/env bash
# Runs every check the project has, in order, and prints a short summary:
# install, the engine-unchanged check, the scope check (no 3D/WebGL, no
# audio files or long splashes, at most four monster types), typecheck (shell, app, Ghosted),
# tests (engine, shell, app, Ghosted), the app and Ghosted builds, typecheck, tests and
# build of Policy Lab and of the Life Triage app, typecheck and tests of
# @decay-engine/life-triage, typecheck and tests of @decay-engine/insight, and the
# landing page (site/).
# "app" is Study Dungeon.
# Run it from anywhere in WSL:  bash scripts/check.sh
# Exit code is 0 only when every step passes.
#
# The three Ghosted steps were added by Kiro (Ghosted task 2.10, design section 8.3).
# The two Insight steps were added by Kiro (task E1).
# The eight Policy Lab and Life Triage steps were added by Kiro, according to the
# developer; this comment was updated by Kiro for the extensions spec (task 5.4).

set -u
cd "$(dirname "$0")/.."

# Use the Linux Node from nvm, not a Windows one that may be earlier on PATH
# (see Session 11 in docs/KIRO_LOG.md).
if [ -d "$HOME/.nvm/versions/node" ]; then
  latest="$(ls -1 "$HOME/.nvm/versions/node" | sort -V | tail -n 1)"
  export PATH="$HOME/.nvm/versions/node/$latest/bin:$PATH"
fi

log_dir="$(mktemp -d)"
results=()
failed=0

step() {
  local name="$1"
  shift
  local log="$log_dir/$(echo "$name" | tr ' /' '__').log"
  printf '%-28s' "$name"
  if "$@" >"$log" 2>&1; then
    local summary
    summary="$(sed 's/\x1b\[[0-9;]*m//g' "$log" | grep -E '^\s+Tests ' | tail -n 1 | sed 's/^\s*//')"
    echo "ok   ${summary}"
    results+=("ok   $name")
  else
    echo "FAIL (log: $log)"
    sed 's/\x1b\[[0-9;]*m//g' "$log" | grep -E 'error|FAIL|×|Error' | head -n 15 | sed 's/^/     /'
    results+=("FAIL $name")
    failed=1
  fi
}

echo "Node $(node --version), pnpm $(pnpm --version)"
step "install"            pnpm install
step "engine unchanged"   bash scripts/check-engine-unchanged.sh
step "scope"              node scripts/check-scope.mjs
step "typecheck shell"    pnpm --filter @decay-engine/shell typecheck
step "typecheck app"      pnpm --filter @decay-engine/study-dungeon typecheck
step "test engine"        pnpm --filter @decay-engine/engine test
step "test shell"         pnpm --filter @decay-engine/shell test
step "test app"           pnpm --filter @decay-engine/study-dungeon test
step "build app"          pnpm --filter @decay-engine/study-dungeon build
step "typecheck ghosted"  pnpm --filter @decay-engine/ghosted typecheck
step "test ghosted"       pnpm --filter @decay-engine/ghosted test
step "build ghosted"      pnpm --filter @decay-engine/ghosted build
step "typecheck policy-lab" pnpm --filter @decay-engine/policy-lab typecheck
step "test policy-lab"      pnpm --filter @decay-engine/policy-lab test
step "build policy-lab"     pnpm --filter @decay-engine/policy-lab build
step "typecheck life-triage" pnpm --filter @decay-engine/life-triage typecheck
step "test life-triage"      pnpm --filter @decay-engine/life-triage test
step "typecheck lt app"     pnpm --filter @decay-engine/life-triage-app typecheck
step "test lt app"          pnpm --filter @decay-engine/life-triage-app test
step "build lt app"         pnpm --filter @decay-engine/life-triage-app build
step "default bundles"   node scripts/check-bundles.mjs
step "typecheck insight"  pnpm --filter @decay-engine/insight typecheck
step "test insight"       pnpm --filter @decay-engine/insight test
step "typecheck persist" pnpm --filter @decay-engine/persist typecheck
step "test persist"      pnpm --filter @decay-engine/persist test
step "typecheck pwa"     pnpm --filter @decay-engine/pwa typecheck
step "test pwa"          pnpm --filter @decay-engine/pwa test
step "typecheck cloud"   pnpm --filter @decay-engine/cloud typecheck
step "test cloud"        pnpm --filter @decay-engine/cloud test
step "landing page"       bash scripts/check-site.sh

echo
if [ "$failed" -eq 0 ]; then
  echo "All checks passed."
else
  echo "Some checks failed. Full logs are in $log_dir"
fi
exit "$failed"
