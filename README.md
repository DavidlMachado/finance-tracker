# Finance Tracker

Personal finance app to track income, expenses by category, recurring expenses (subscriptions),
monthly budgets, spending statistics, and investments, in multiple currencies.

**Stack:** React + JavaScript + Vite + Tailwind + Recharts · Python + FastAPI + SQLAlchemy + PostgreSQL

## Run locally
```bash
docker compose up -d db                                   # PostgreSQL
cd backend && uv sync && uv run uvicorn app.main:app --reload   # http://localhost:8000
cd frontend && npm install && npm run dev                 # http://localhost:5173
```

## Tests
```bash
cd backend && uv run pytest        # unit + integration, coverage >= 80%
cd frontend && npm test            # unit + component + integration, coverage >= 80%
scripts/test-guard.sh origin/main  # existing tests untouched, no skips, coverage not lowered
```

## Docs
- [Business rules](docs/business-rules.md)
- [API contract](docs/api-contract.md)
- [Testing rules](docs/testing.md)
- [Roadmap](docs/roadmap.md)
- [Team workflow (AI agents)](docs/team-workflow.md)
