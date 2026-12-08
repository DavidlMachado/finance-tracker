# Finance Tracker

A personal finance app to track where my money goes: income, expenses by category,
subscriptions and other fixed costs, monthly budgets, spending statistics, and investments,
in multiple currencies.

> **Transparency note.** This project has a second purpose: it is an experiment in **how to build
> software well with AI agents**. I act as the product owner. The code is planned, written, reviewed
> and merged by a team of Claude agents, under rules that are enforced automatically by tests and
> GitHub, not by trust. Everything about how that works is documented below and in [`docs/`](docs/),
> including what goes wrong.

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

```bash
docker compose up -d db                                          # PostgreSQL
cd backend && uv sync && uv run uvicorn app.main:app --reload    # API on http://localhost:8000
cd frontend && npm install && npm run dev                        # App on http://localhost:5173
```

Run the tests:

```bash
cd backend && uv run pytest        # unit + integration (starts a throwaway database in Docker)
cd frontend && npm test            # unit + component + integration
scripts/test-guard.sh origin/main  # checks that existing tests were not changed or skipped
```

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
6. On approval, GitHub merges it automatically, **but only if every check is green.**

I don't approve individual pull requests. That's deliberate: the point is to find out how far
automatic guardrails can replace a human click.

### Guardrails (enforced, not just written down)
- **Protected `main`:** nobody, human or AI, can push directly or merge with a failing check.
- **Three required checks on every PR:** backend tests, frontend tests, and the *test guard*.
- **Tests are a contract.** If new code breaks an old test, the code is wrong, not the test. The
  [test guard](scripts/test-guard.sh) fails any PR that edits or deletes an existing test, unless I
  approved that behaviour change during planning. It also blocks skipped tests and lowered coverage.
- **Behaviour changes are human decisions.** An agent that thinks existing behaviour should change
  must stop and ask.
- **Separate ownership:** each engineer can only touch its own folder; only the orchestrator edits `docs/`.
- **Milestone demos:** tests catch regressions; me trying the app catches "that's not what I wanted".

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
