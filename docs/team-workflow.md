# Team workflow (AI agents)

```mermaid
flowchart TD
    H["👤 Product owner (human)"] -- plans tasks with --> O["Orchestrator · Opus"]
    O -- GitHub issues --> FE["Frontend engineer · Opus"]
    O -- GitHub issues --> BE["Backend engineer · Opus"]
    FE -- precise specs --> C1["Coders · Haiku"]
    BE -- precise specs --> C2["Coders · Haiku"]
    C1 --> PR1["Pull request"]
    C2 --> PR2["Pull request"]
    PR1 & PR2 --> R["Reviewer · Opus (fresh context)"]
    R -- "APPROVE + all CI green" --> M[("main")]
    R -- "CHANGES REQUESTED" --> FE & BE
```

## Roles
| Role | Model | Where | Does |
|---|---|---|---|
| Product owner | human | chat with the orchestrator | Decides what to build, approves behaviour changes during planning, tries the app at each milestone |
| Orchestrator | Opus | main checkout | Turns the plan into the API contract, business rules and GitHub issues; dispatches issues; unblocks |
| Frontend engineer | Opus | worktree `../finance-tracker-frontend` | Designs `frontend/` changes and splits them into small specs |
| Backend engineer | Opus | worktree `../finance-tracker-backend` | Designs `backend/` changes and splits them into small specs |
| Coder | Haiku | subagent of an engineer | Writes the code and tests for one spec |
| Reviewer | Opus | subagent, fresh context | Reviews each PR; its APPROVE is required to merge |

## Why it is built this way
- **Subagents can't spawn subagents in Claude Code.** So engineers run as their own Claude sessions, and coders and reviewers are their subagents.
- **Git worktrees** let both engineers work at the same time without touching each other's files.
- **GitHub issues** are the task queue; PRs close them.
- **`docs/api-contract.md`** keeps frontend and backend in sync. Only the orchestrator edits it.
- **Haiku writes, Opus thinks.** Expensive models design and review; the cheap, fast model types.

## Pull request lifecycle (no human approval per PR)
1. **Engineer** branches from `main`, delegates units to coders, runs the full test suite.
2. **Engineer** pushes and opens the PR (`Closes #n`).
3. **Reviewer** (new subagent, no memory of writing the code) reviews the PR and posts `Reviewer verdict: APPROVE (<sha>)` or `Reviewer verdict: CHANGES REQUESTED (<sha>)`.
4. On APPROVE **for the PR's current head commit**, the engineer enables **auto-merge**. GitHub merges only when `backend`, `frontend` and `test-guard` are green and the branch is up to date.
5. Red check or changes requested → the engineer **disables auto-merge first**, coders fix the **code**, a new review runs on the new commit, repeat (max 3 rounds, then the orchestrator steps in).

## Guardrails that replace human approval
**Enforced (GitHub + CI):**
- Protected `main`: required checks `backend`, `frontend`, `test-guard`; branch must be up to date; no force pushes; squash-only.
- Test guard: existing tests can't change without the `behaviour-change` label and a listing in the PR body; no skipped tests; coverage can't go down; each PR has exactly one of `frontend` / `backend` / `docs` and only touches that owner's files.
- Limit: these stop mistakes, not deliberate cheating. Agents set the labels themselves, and a `docs` PR can change the guard or CI, which run in their edited form on that PR.

**Followed by the agents (instructions only):**
- Reviewer APPROVE for the head commit before auto-merge; auto-merge disabled before any new push. `/status` flags violations.
- `behaviour-change` is set only by the orchestrator after the human agrees during planning.
- Each agent uses only its own role label; only the orchestrator changes `scripts/`, `.github/`, `.claude/`, `CLAUDE.md` and `docs/`.
- Mid-task, an engineer who thinks behaviour must change stops and reports.

**Human checkpoint:** a demo at the end of each milestone.

## Setup (once)
1. `gh auth login`
2. Install deps: `cd backend && uv sync`, `cd frontend && npm install`.
3. `./scripts/setup-team.sh` creates the engineers' worktrees and the four labels.

## Loop
1. **Plan** with the orchestrator → `/plan-tasks <feature>` → issues on GitHub.
2. **Dispatch**: the orchestrator starts a frontend and a backend engineer session, each running `/work <issue>`.
3. **Build → PR → review → auto-merge**, in parallel.
4. **`/status`** in the orchestrator session shows progress and anything stuck.
5. End of milestone → demo.

## Tips
- Keep issues small. Haiku does well with precise, narrow specs and badly with vague ones.
- If coders keep failing, the spec is too vague: tighten the design step rather than using a bigger coder model.
