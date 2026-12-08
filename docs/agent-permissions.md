# Agent permissions (proposal)

Without these, every engineer session asks before each `git push`, `gh`, `uv`, `npm` or `docker`
command. The product owner installs this file by hand: agents never change their own permissions.

## What it allows
- Read-only and branch git commands, commit, and push to feature branches.
- `gh pr` / `gh issue` (open PRs, comment, enable auto-merge), `gh run` (read CI).
- Project tooling: `uv`, `npm`, `npx`, `docker compose`, `docker ps`, the test guard.
- File edits inside the project (`acceptEdits`).

## What it blocks
- Force pushes and pushing to `main` (GitHub blocks these too).
- `gh api` (could change repo settings or branch protection), `gh repo`, `gh auth`, `gh secret`.
- Destructive git commands (`reset --hard`, `clean`, `branch -D`) and `rm -rf`. These still ask.

## Install
Save as `.claude/settings.json` at the repository root, commit it in a `docs` PR, and run
`scripts/setup-team.sh` afterwards so the engineers' worktrees get it.

```json
{
  "permissions": {
    "defaultMode": "acceptEdits",
    "allow": [
      "Bash(git status:*)", "Bash(git diff:*)", "Bash(git log:*)", "Bash(git show:*)",
      "Bash(git rev-parse:*)", "Bash(git merge-base:*)", "Bash(git branch --show-current)",
      "Bash(git fetch:*)", "Bash(git pull --ff-only:*)", "Bash(git switch:*)",
      "Bash(git add:*)", "Bash(git commit:*)", "Bash(git push -u origin HEAD)", "Bash(git push)",
      "Bash(gh pr:*)", "Bash(gh issue:*)", "Bash(gh run:*)", "Bash(gh label list:*)",
      "Bash(uv:*)", "Bash(npm:*)", "Bash(npx:*)",
      "Bash(docker compose:*)", "Bash(docker ps:*)",
      "Bash(scripts/test-guard.sh:*)"
    ],
    "deny": [
      "Bash(git push --force:*)", "Bash(git push -f:*)", "Bash(git push origin main:*)",
      "Bash(gh api:*)", "Bash(gh repo:*)", "Bash(gh auth:*)", "Bash(gh secret:*)",
      "Bash(gh pr merge --admin:*)",
      "Bash(rm -rf:*)"
    ]
  }
}
```
