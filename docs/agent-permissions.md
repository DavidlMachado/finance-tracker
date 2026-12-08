# Agent permissions (proposal)

Without these, every engineer session asks before each `git push`, `gh pr`, `uv run pytest` or `npm test`.
**The product owner installs this by hand. Agents never change their own permissions.**

## Design
- **Exact commands only.** Broad rules like `Bash(uv:*)` or `Bash(npm:*)` would let an agent run anything
  (`uv run <any program>`, `npm exec …`), which makes every deny useless. So only the commands the workflow
  needs are allowed; everything else still asks.
- **Not in git.** It's installed as `.claude/settings.local.json` in each checkout (gitignored). A committed
  `.claude/settings.json` could be changed by an agent in a `docs` PR that merges with no human.
- **Agents can't edit it:** `Edit`/`Write` on any `.claude/settings*.json` is denied.

## Still asks (on purpose)
Adding packages (`uv add`, `npm install <pkg>`), `gh pr edit` / `gh issue edit` (changing labels on an
existing PR or issue), destructive git (`reset --hard`, `clean`, `branch -D`), any other program.
Note: `gh pr create` / `gh issue create` can still set labels (including `behaviour-change`) at creation
without a prompt.

## Always blocked
Force pushes, pushing to `main`, `gh api`, `gh repo`, `gh auth`, `gh secret`, `gh label`,
`gh pr merge --admin`, `rm -rf` / `rm -fr`, editing `.claude/settings*.json`.

## Install
Save the JSON below as `.claude/settings.local.json` in **each** checkout:
- `~/Pessoal/finance-tracker` (orchestrator)
- `~/Pessoal/finance-tracker-frontend` and `~/Pessoal/finance-tracker-backend` (created by `scripts/setup-team.sh`)

```json
{
  "permissions": {
    "defaultMode": "acceptEdits",
    "allow": [
      "Bash(git status:*)", "Bash(git diff:*)", "Bash(git log:*)", "Bash(git show:*)",
      "Bash(git rev-parse:*)", "Bash(git merge-base:*)", "Bash(git branch --show-current)",
      "Bash(git fetch)", "Bash(git fetch origin)", "Bash(git pull --ff-only)", "Bash(git switch:*)",
      "Bash(git add:*)", "Bash(git commit:*)", "Bash(git push -u origin HEAD)", "Bash(git push)",
      "Bash(gh pr create:*)", "Bash(gh pr view:*)", "Bash(gh pr diff:*)", "Bash(gh pr checks:*)",
      "Bash(gh pr list:*)", "Bash(gh pr comment:*)", "Bash(gh pr merge:*)", "Bash(gh pr update-branch:*)",
      "Bash(gh issue view:*)", "Bash(gh issue list:*)", "Bash(gh issue comment:*)", "Bash(gh issue create:*)",
      "Bash(gh run list:*)", "Bash(gh run view:*)",
      "Bash(uv sync)", "Bash(uv sync --locked)", "Bash(uv run pytest:*)", "Bash(uv run ruff:*)",
      "Bash(npm ci)", "Bash(npm install)", "Bash(npm test:*)", "Bash(npm run lint:*)", "Bash(npm run build)",
      "Bash(npx vitest run:*)",
      "Bash(docker compose up -d db)", "Bash(docker compose ps)", "Bash(docker ps)",
      "Bash(scripts/test-guard.sh:*)", "Bash(PR_LABELS=docs scripts/test-guard.sh:*)"
    ],
    "deny": [
      "Bash(git push --force:*)", "Bash(git push -f:*)", "Bash(git push --force-with-lease:*)",
      "Bash(git push origin main:*)",
      "Bash(gh api:*)", "Bash(gh repo:*)", "Bash(gh auth:*)", "Bash(gh secret:*)", "Bash(gh label:*)",
      "Bash(gh pr merge --admin:*)",
      "Bash(rm -rf:*)", "Bash(rm -fr:*)",
      "Edit(**/.claude/settings*.json)", "Write(**/.claude/settings*.json)"
    ]
  }
}
```

## Limits (be honest about them)
- Deny rules match the start of a command; they are a backstop.
- Testing means running repository code: with edits auto-accepted, an agent can change tests, `package.json`
  scripts, `docker-compose.yml` or the test guard and then run them through the allowed commands. So these
  permissions reduce prompts and accidents; they are **not** a sandbox.
- `git log` / `git diff` / `git show --output=<file>` can write files, which the `Edit`/`Write` deny doesn't
  cover.
- `gh pr merge` can merge any PR whose checks are green, with or without a reviewer APPROVE; and since all
  agents share one account, a verdict comment can be posted by anyone (see the README's Guardrails).
- The hard limits are GitHub's: branch protection (enforced for admins too) and required checks.
