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
done
gh label create frontend --color 1D76DB --description "Frontend engineer (frontend/)" --force >/dev/null
gh label create backend --color 0E8A16 --description "Backend engineer (backend/)" --force >/dev/null
gh label create docs --color C5DEF5 --description "Orchestrator: docs, rules, CI and tooling (no app code)" --force >/dev/null
gh label create behaviour-change --color D93F0B --description "Approved change of existing behaviour; existing tests may change" --force >/dev/null

cat <<MSG
Done. Open three terminals (or three Claude desktop sessions):
  1. Orchestrator:  cd $(pwd)                && claude --model opus
  2. Frontend:      cd $(realpath ../${repo}-frontend) && claude --model opus
  3. Backend:       cd $(realpath ../${repo}-backend)  && claude --model opus
MSG
