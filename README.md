# Finance Tracker

A personal finance app to track where my money goes: income, expenses by category,
subscriptions and other fixed costs, monthly budgets, spending statistics, and investments,
in multiple currencies.

> **Transparency note.** This project has a second purpose: it is an experiment in **how to build
> software well with AI agents**. I act as the product owner. The code is planned, written, reviewed
> and merged by a team of Claude agents. Some rules are enforced automatically by tests and GitHub;
> others are instructions the agents follow. Below I say which is which. Everything about how it
> works is documented here and in [`docs/`](docs/), including what goes wrong.

---

## What the app does

| Feature | What you can do | Status |
|---|---|---|
| **Income & expenses** | Record transactions with amount, currency, date, category and notes | 🔜 Milestone 1 |
| **Categories** | Editable categories with optional subcategories (Housing → Rent, Electricity) | 🔜 Milestone 1 |
| **Multi-currency** | Record in any currency; everything is totalled in your base currency (EUR by default) | 🔜 Milestone 1 |
| **Recurring expenses** | Subscriptions, rent, gym… created automatically every month or year | 🔜 Milestone 2 |
| **Dashboard** | Spending by category, income vs expenses over 12 months, savings rate, fixed vs variable | 🔜 Milestone 3 |
| **Budgets** | Monthly limit per category, progress bar (green / orange / red) and warnings | 🔜 Milestone 3 |
| **Investments** | Holdings, buys and sells, automatic prices, gains and allocation | 🔜 Milestone 4 |
| **Extras** | Net worth, bank CSV import, "safe to spend", login | 🔜 Milestone 5 |

### How it works
- **One place for money in and out.** Income and expenses are both transactions, each with a category.
  A category can have subcategories; totals roll up, and charts let you drill down.
- **Exact money.** Amounts are never floating-point numbers, so totals never drift by a cent.
- **Currencies that don't rewrite history.** Each transaction stores the exchange rate of its own day
  (European Central Bank rates). Last year's totals stay the same when rates move.
- **Fixed costs take care of themselves.** A recurring rule (e.g. Netflix, €12.99 on the 5th) creates
  the real expense when it's due, so statistics and budgets are always complete.
- **Budgets that warn early.** Orange at 80% of the monthly limit, red when you go over. A budget on
  "Housing" includes all its subcategories.
- **Investments are savings, not spending.** Money moved into investments doesn't inflate your expenses.
  Prices come from Yahoo Finance and CoinGecko, with manual entry for anything else.

All the detailed rules are in [docs/business-rules.md](docs/business-rules.md).

### Stack
- **Frontend:** React + JavaScript, Vite, Tailwind CSS, Recharts
- **Backend:** Python, FastAPI, SQLAlchemy, Alembic, PostgreSQL
- **Tests:** pytest, Vitest, React Testing Library, testcontainers (Playwright from milestone 3)
- **CI:** GitHub Actions

---

## Run it locally

Requirements: Docker, Python 3.12 with [uv](https://docs.astral.sh/uv/), Node 24+.

From the repository root, start the database:

```bash
docker compose up -d db
```

In one terminal, start the API (http://localhost:8000):

```bash
cd backend && uv sync && uv run uvicorn app.main:app --reload
```

In a second terminal, start the app (http://localhost:5173):

```bash
cd frontend && npm install && npm run dev
```

Run the tests, each from the repository root:

```bash
cd backend && uv run pytest
```

```bash
cd frontend && npm test
```

```bash
scripts/test-guard.sh origin/main
```

The backend tests start their own throwaway database in Docker. The test guard checks that existing
tests weren't changed or skipped.

---

## How this project is built: an AI development team

```mermaid
flowchart TD
    H["👤 Me (product owner)"] -- plan tasks together --> O["Orchestrator · Claude Opus"]
    O -- GitHub issues --> FE["Frontend engineer · Claude Opus"]
    O -- GitHub issues --> BE["Backend engineer · Claude Opus"]
    FE -- precise specs --> C1["Coders · Claude Haiku"]
    BE -- precise specs --> C2["Coders · Claude Haiku"]
    C1 --> PR1["Pull request"]
    C2 --> PR2["Pull request"]
    PR1 & PR2 --> R["Reviewer · Claude Opus"]
    R -- "APPROVE + all tests green" --> M[("main")]
    R -- "changes requested" --> FE & BE
```

| Role | Model | Responsibility |
|---|---|---|
| **Me** | human | Decide what to build, plan tasks with the orchestrator, approve any change to existing behaviour, try the app at the end of each milestone |
| **Orchestrator** | Claude Opus | Turns our plan into business rules, an API contract and GitHub issues; dispatches them; unblocks |
| **Frontend engineer** | Claude Opus | Owns `frontend/`. Designs each change and splits it into small, precise specs |
| **Backend engineer** | Claude Opus | Owns `backend/`. Same, for the API and database |
| **Coders** | Claude Haiku | Write the code and tests for one spec. Fast and cheap; they don't make design decisions |
| **Reviewer** | Claude Opus | Reviews every pull request with fresh eyes. Its approval is required to merge |

The idea: **the expensive model thinks, the cheap model types.** Opus designs and reviews; Haiku writes.
The two engineers work in parallel in separate [git worktrees](https://git-scm.com/docs/git-worktree), and the
frontend and backend stay in sync through a single [API contract](docs/api-contract.md) that only the
orchestrator can change.

### The life of a change
1. I describe what I want; the orchestrator and I agree on the details and the rules.
2. The orchestrator writes the GitHub issues: goal, acceptance criteria, and **the tests that must exist**.
3. An engineer picks up an issue, designs it, and hands small specs to Haiku coders.
4. The engineer opens a pull request.
5. A reviewer that didn't write the code checks it against the issue, the contract and the rules,
   and posts its verdict on the PR.
6. On approval of the latest commit, the engineer turns on GitHub auto-merge, which merges
   **only once every check is green.**

I don't approve individual pull requests. That's deliberate: the point is to find out how far
automatic guardrails can replace a human click.

### Guardrails

**Enforced by GitHub and CI.** These catch mistakes automatically, on every PR:
- **Protected `main`:** nobody, human or AI, can push directly, force-push, or merge with a failing check
  or an out-of-date branch.
- **Three required checks on every PR:** backend tests, frontend tests, and the *test guard*.
- **The [test guard](scripts/test-guard.sh)** fails a PR that:
  - edits or deletes an existing test, unless the PR has the `behaviour-change` label and lists the file;
  - skips or focuses tests, or lowers the coverage threshold;
  - changes files outside its owner's folder (`frontend` → `frontend/` only, `backend` → `backend/` only,
    `docs` → no application code).

These are strong against honest mistakes, not against an agent that tries to cheat: the agents choose
the PR labels themselves, and a `docs` PR can edit the test guard or the CI workflow, which then run
in their edited form on that same PR.

**Followed by the agents, not enforced.** These are instructions in [CLAUDE.md](CLAUDE.md) and the
agent files; an agent could break them:
- **The reviewer's approval.** It's a PR comment, not a GitHub review: all agents share my GitHub
  account, and GitHub doesn't let an account approve its own PR. The engineer is instructed to enable
  auto-merge only after an APPROVE for the latest commit, and to turn it off before pushing anything new.
- **Behaviour changes are human decisions.** The `behaviour-change` label is meant to be set only by the
  orchestrator after I agree during planning, but any agent with the account could add it.
- **"Fix the code, not the test."** The test guard blocks editing old tests; the agents are told never to
  ask for the label themselves.
- **Role labels and the guard itself.** Agents are told to use only their own role label, and only the
  orchestrator changes `scripts/`, `.github/` and the rules. The reviewer gives any PR that touches them
  extra scrutiny.

**Human checkpoint:** at the end of each milestone I try the app. Tests catch regressions; a demo
catches "that's not what I wanted".

Making the second group enforceable (for example, a separate GitHub account for the agents so the
reviewer and I can give real approvals) is one of the things this experiment may lead to.

### What I want to learn
- Can a cheap model write good code if the specs are precise enough?
- Do automatic guardrails make human approval of every change unnecessary?
- Where do AI agents still need a human: requirements, design, or judgement calls?

I'll add notes here as the project goes. The full agent instructions are in the repo:
[CLAUDE.md](CLAUDE.md), [`.claude/agents/`](.claude/agents/), [`.claude/commands/`](.claude/commands/),
and the [team workflow](docs/team-workflow.md).

---

## Repository layout

```
├── backend/              FastAPI app and its tests (unit/, integration/)
├── frontend/             React app; tests live next to each file (*.test.jsx)
├── docs/                 business rules, API contract, testing rules, roadmap, team workflow
├── scripts/              test guard, team setup
├── .claude/              agent definitions (coder, reviewer) and team commands
├── .github/workflows/    CI
└── CLAUDE.md             the rules every agent reads first
```

## Docs
- [Business rules](docs/business-rules.md)
- [API contract](docs/api-contract.md)
- [Testing rules](docs/testing.md)
- [Roadmap](docs/roadmap.md)
- [Team workflow](docs/team-workflow.md)
- [Agent permissions](docs/agent-permissions.md)
