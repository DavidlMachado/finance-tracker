# Finance Tracker: team rules (read by every agent)

Personal finance app: income, expenses with categories/subcategories, recurring expenses,
budgets, statistics, and investments. Multi-currency. Runs locally (no auth yet).
Business rules live in `docs/business-rules.md`. The API lives in `docs/api-contract.md`.

## Stack
- **backend/**: Python 3.12, FastAPI, SQLAlchemy 2, Alembic, PostgreSQL. Managed with `uv`. Lint: ruff.
- **frontend/**: React + **JavaScript** (`.jsx`, no TypeScript), Vite, Tailwind, Recharts. Lint: ESLint.
- Local database for running the app: `docker compose up -d db`. Tests start their own throwaway database (testcontainers); Docker must be running.

## Commands
| What | Command |
|---|---|
| Backend tests (full, needs Docker) | `cd backend && uv run pytest` |
| Backend quick tests (no DB, while coding) | `cd backend && uv run pytest -m unit --no-cov` |
| Backend lint | `cd backend && uv run ruff check . && uv run ruff format --check .` |
| Backend run | `cd backend && uv run uvicorn app.main:app --reload` |
| Frontend tests | `cd frontend && npm test` |
| Frontend lint | `cd frontend && npm run lint` |
| Frontend run | `cd frontend && npm run dev` |
| Test guard | `scripts/test-guard.sh origin/main` |

## Roles
- **Orchestrator** (Opus, main checkout): plans with the human, owns `docs/`, creates GitHub issues, reviews and merges PRs. Never writes feature code.
- **Frontend engineer** (Opus, worktree `../finance-tracker-frontend`): owns `frontend/`. Issues labelled `frontend`.
- **Backend engineer** (Opus, worktree `../finance-tracker-backend`): owns `backend/`. Issues labelled `backend`.
- **coder** subagent (Haiku): writes the code. Engineers design and delegate; they do not edit source files themselves.
- **reviewer** subagent: reviews every change before push.

## Hard rules
1. Engineers only touch their own folder. `docs/` (API contract, business rules) is changed only by the orchestrator. Need a change? Comment on the issue and stop.
2. One issue = one branch = one PR. Branch: `feat/<issue>-<short-name>` (or `fix/...`). `main` is protected: everything goes through a PR with green checks.
3. Never merge your own PR. Only the orchestrator merges, and only with the human's approval.
4. PR body starts with `Closes #<issue>` and lists the tests added and their results.

## Money rules
- Never use floats for money. Backend: `Decimal` and `NUMERIC(14,2)` (`NUMERIC(20,8)` for investment quantities/prices). API: amounts are **strings** (`"12.50"`). Frontend: parse only for display or charts, never to compute stored values.
- Every amount has a currency (ISO 4217, e.g. `EUR`). Totals are computed in the user's base currency using the rate stored on each transaction.

## Testing rules (strict, enforced by CI)
Full details in `docs/testing.md`.
1. **All tests must pass.** No PR is merged with a red check.
2. **New behaviour comes with new tests** (unit, plus component/integration where it applies).
3. **An old test fails = you broke something.** Fix the code, never the test.
4. **Existing tests change only for an approved behaviour change**: the issue has the `behaviour-change` label and the PR body lists each test file allowed to change under `Allowed test changes:`. Otherwise stop and report to the orchestrator.
5. **Bug fix = failing regression test first**, then the fix.
6. **Never** use `skip`, `xfail`, `.only`, `xit`, `xdescribe` or `.todo`, and never lower coverage thresholds.
