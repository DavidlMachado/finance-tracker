#!/usr/bin/env bash
# Test guard: protects existing tests and coverage thresholds.
# Usage: scripts/test-guard.sh <base-ref>        (e.g. origin/main)
# Env (set by CI from the PR):
#   BEHAVIOUR_CHANGE=true   the PR has the `behaviour-change` label
#   PR_BODY                 the PR description; must list each changed test file
#                           under "Allowed test changes:"
#   PR_LABELS               comma-separated PR labels; when set, the folder (scope)
#                           check runs: exactly one of frontend / backend / docs, and
#                           frontend -> only frontend/, backend -> only backend/,
#                           docs -> nothing in frontend/ or backend/
set -uo pipefail
base="${1:-origin/main}"
cd "$(git rev-parse --show-toplevel)"
fail=0
err() { echo "::error::$*"; fail=1; }

# Lines after "Allowed test changes:" in the PR body, one path each, with list
# markers and backticks stripped, so only exact paths match.
allowed_tests() {
  sed -n '/Allowed test changes:/,$p' <<<"${PR_BODY:-}" | tail -n +2 \
    | sed -E 's/^[[:space:]]*[-*+][[:space:]]+//; s/`//g; s/[[:space:]]+$//'
}

is_test_file() {
  case "$1" in
    backend/tests/*) return 0 ;;
    frontend/e2e/*|frontend/src/test/*) return 0 ;;
    *.test.js|*.test.jsx|*.spec.js|*.spec.jsx) return 0 ;;
  esac
  return 1
}

# 1. Existing test files must not be modified, deleted or renamed
#    without an approved behaviour change listing them.
merge_base="$(git merge-base "$base" HEAD)"
# NUL-separated, unquoted paths: names with spaces or non-ASCII characters can't slip through.
gitdiff() { git -c core.quotePath=false diff -z "$@"; }
while IFS= read -r -d '' status; do
  IFS= read -r -d '' path
  files=("$path")
  case "$status" in
    R*) IFS= read -r -d '' newpath; files+=("$newpath") ;;
    C*) IFS= read -r -d '' newpath; continue ;;   # a copy leaves its source unchanged; the copy is new
    A*) continue ;;                               # new files are always fine
  esac
  for f in "${files[@]}"; do
    is_test_file "$f" || continue
    if [ "${BEHAVIOUR_CHANGE:-false}" != "true" ]; then
      err "Existing test changed ($status): $f. Fix the code, not the test. Test changes need the 'behaviour-change' label."
    elif ! grep -qxF -- "$f" <<<"$(allowed_tests)"; then
      err "Test $f changed but is not listed under 'Allowed test changes:' in the PR body."
    fi
  done
done < <(gitdiff --name-status "$merge_base" HEAD; gitdiff --name-status HEAD)

# 2. No skipped / focused / disabled tests anywhere.
pattern='pytest\.mark\.skip|pytest\.skip\(|pytest\.mark\.xfail|pytest\.xfail\(|\b(it|test|describe)\.(skip|only|todo|fails)\b|\b(xit|xdescribe|xtest|fit|fdescribe)\('
hits="$(git ls-files backend/tests 'frontend/**/*.test.*' 'frontend/**/*.spec.*' 'frontend/e2e/**' \
        | xargs -r grep -nE "$pattern" 2>/dev/null || true)"
if [ -n "$hits" ]; then
  err "Skipped/focused tests are not allowed:"; echo "$hits"
fi

# 3. Coverage thresholds may only go up.
num() { grep -oE "$2" <<<"$1" | grep -oE '[0-9]+' | head -1; }
check_threshold() { # file regex label
  local old new
  old="$(num "$(git show "$merge_base:$1" 2>/dev/null)" "$2")"
  new="$(num "$(cat "$1" 2>/dev/null)" "$2")"
  if [ -n "$old" ] && { [ -z "$new" ] || [ "$new" -lt "$old" ]; }; then
    err "$3 coverage threshold lowered or removed ($old -> ${new:-none})."
  fi
}
check_threshold backend/pyproject.toml 'cov-fail-under=[0-9]+' "Backend"
for k in lines functions branches statements; do
  check_threshold frontend/vite.config.js "$k: [0-9]+" "Frontend $k"
done

# 4. Scope: each role only changes its own folder (PRs only).
if [ -n "${PR_LABELS+set}" ]; then
  roles=()
  for r in frontend backend docs; do
    case ",${PR_LABELS}," in *",$r,"*) roles+=("$r") ;; esac
  done
  if [ "${#roles[@]}" -ne 1 ]; then
    err "PR must have exactly one of the labels frontend, backend, docs (has: ${PR_LABELS:-none})."
  else
    while IFS= read -r -d '' f; do
      [ -z "$f" ] && continue
      case "${roles[0]}" in
        frontend) [[ "$f" == frontend/* ]] || err "frontend PR changes a file outside frontend/: $f" ;;
        backend)  [[ "$f" == backend/*  ]] || err "backend PR changes a file outside backend/: $f" ;;
        docs)     [[ "$f" == frontend/* || "$f" == backend/* ]] && err "docs PR changes application code: $f" ;;
      esac
    done < <(gitdiff --no-renames --name-only "$merge_base" HEAD; gitdiff --no-renames --name-only HEAD)
  fi
fi

if [ "$fail" -eq 0 ]; then echo "Test guard: OK"; fi
exit "$fail"
