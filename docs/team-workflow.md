# Team workflow (AI agents)

```
                 You
                  │  plan together
                  ▼
        ┌──────────────────────┐
        │ ORCHESTRATOR (Opus)  │  /plan-tasks  → GitHub issues + api-contract.md
        │ repo on main         │  /merge-review → review + merge PRs
        └─────────┬────────────┘
        issues    │ labelled frontend / backend
       ┌──────────┴───────────┐
       ▼                      ▼
┌───────────────┐      ┌───────────────┐
│ FRONTEND ENG  │      │ BACKEND ENG   │   Opus, each in its own git worktree
│ /work <issue> │      │ /work <issue> │   design → delegate → review → push → PR
└──┬────────┬───┘      └──┬────────┬───┘
   ▼        ▼             ▼        ▼
 coder    coder         coder    coder     Haiku subagents: write code + tests
   └──┬─────┘             └──┬─────┘
      ▼                      ▼
  reviewer               reviewer          subagent: must APPROVE before push
```

## Why it is built this way
- **Subagents can't spawn subagents in Claude Code.** So the engineers can't be subagents of the orchestrator, or they couldn't spawn their Haiku coders. Each engineer runs as its own Claude session, and the coders and reviewers are its subagents.
- **Git worktrees** let both engineers work at the same time without touching each other's files or branches.
- **GitHub issues** are the task queue. The orchestrator writes them, the engineers read them, and the PRs close them.
- **`docs/api-contract.md`** is how frontend and backend stay in sync. Only the orchestrator edits it, so the two engineers never guess each other's API.
- **Two review gates:** the engineer's reviewer checks before push, and the orchestrator's `/merge-review` checks before merge, including whether the frontend and backend PRs fit together.

## Setup (once)
1. Install the `gh` CLI and run `gh auth login`.
2. The repo already has these files.
3. Install deps: `cd backend && uv sync`, `cd frontend && npm install`.
4. Run `./scripts/setup-team.sh` and open the three sessions it prints.

## Daily loop
1. **Orchestrator:** talk through the feature, then `/plan-tasks <feature>`. Approve the issues.
2. **Frontend session:** `/work 12`. **Backend session:** `/work 13`. They run in parallel.
3. Each engineer designs the work, spawns Haiku coders, gets reviewer approval, pushes, and opens a PR.
4. **Orchestrator:** `/merge-review`. You approve the merges.
5. In each engineer session, start the next `/work`. It always branches fresh from `origin/main`.

## Tips
- Keep issues small. Haiku does well with precise, narrow specs and badly with vague ones.
- If coders keep failing a unit, the engineer's spec is too vague. Tighten `/work` step 3 rather than switching to a bigger coder model.
- Optional: add a GitHub Action with Claude code review on PRs as a third gate.

## Pull request lifecycle
1. **Engineer** branches from `main`, delegates to coders, runs the full suite, gets the reviewer's APPROVE.
2. **Engineer** pushes and opens the PR (`Closes #n`), and posts the reviewer report as a PR comment.
3. **GitHub Actions** runs `backend`, `frontend`, `test-guard`. Red → the engineer fixes the code and pushes again.
4. **Orchestrator** (`/merge-review`) checks CI, reviews against the issue, contract and the other side's PRs, and posts its review as a comment.
5. **Product owner (you)** gives the final OK in chat.
6. **Orchestrator** squash-merges. The branch is deleted and the issue closes.

GitHub itself refuses the merge unless all three checks are green and the branch is up to date with `main`.

## Test gate
Every PR must pass `backend`, `frontend` and `test-guard` in CI. See [testing.md](testing.md).
