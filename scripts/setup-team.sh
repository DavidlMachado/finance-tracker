#!/usr/bin/env bash
# Run once from the repo root (on main) after the first commit is pushed to GitHub.
# Creates one worktree per engineer, next to the repo, plus the issue labels.
set -euo pipefail
repo="$(basename "$(git rev-parse --show-toplevel)")"
cd "$(git rev-parse --show-toplevel)"

git fetch origin
for role in frontend backend; do
  dir="../${repo}-${role}"
  if [ ! -d "$dir" ]; then
    git worktree add "$dir" -b "${role}-base" origin/main
  fi
  gh label create "$role" --force >/dev/null
done

cat <<MSG
Done. Open three terminals (or three Claude desktop sessions):
  1. Orchestrator:  cd $(pwd)                && claude --model opus
  2. Frontend:      cd $(realpath ../${repo}-frontend) && claude --model opus
  3. Backend:       cd $(realpath ../${repo}-backend)  && claude --model opus
MSG
