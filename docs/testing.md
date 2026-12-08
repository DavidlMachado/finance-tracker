# Testing rules

Tests exist to make sure behaviour never changes by accident. They are a contract.

## Layers
| Layer | Backend | Frontend | Location |
|---|---|---|---|
| Unit | pytest (`@pytest.mark.unit`) | Vitest | `backend/tests/unit/`, `frontend/src/**/*.test.js` |
| Component | n/a | Vitest + React Testing Library | `frontend/src/**/*.test.jsx` |
| Integration | pytest + FastAPI TestClient + real PostgreSQL (`@pytest.mark.integration`) | Pages against a mock API following the contract (MSW) | `backend/tests/integration/`, `frontend/src/**/*.test.jsx` |
| End-to-end (from milestone 3) | Playwright, real backend + frontend | | `frontend/e2e/` |

## When they run
- **While coding (fast loop):** coders may run only the quick tests:
  `cd backend && uv run pytest -m unit --no-cov` and `cd frontend && npx vitest run <file>`.
- **Before pushing (full suite, mandatory):** the engineer runs everything. The reviewer runs it again on the opened PR.
  Backend database tests need **Docker running**.
- CI (GitHub Actions) on every PR and push to `main`: `backend`, `frontend` and `test-guard` jobs. All three are required to merge.

## Test database
- Backend integration tests use **testcontainers**: each test run starts a fresh, throwaway PostgreSQL
  in Docker and removes it at the end. The same happens locally and in CI.
- Tests **never** connect to the development database (`finance`), so they can never touch real data.
- If Docker is not running, the database tests **fail** with a clear message ("start Docker").
  They are never skipped automatically: a silent skip could hide a broken feature.

## Rules
1. All tests must pass. A red PR is never merged.
2. New behaviour comes with new tests. Each issue lists the tests it requires.
3. **An old test fails → the new code broke an unrelated feature. Fix the code, not the test.**
4. Existing tests change only for an approved behaviour change:
   - the product owner approves it,
   - the issue and PR get the `behaviour-change` label,
   - the PR body ends with a section listing each test file, exactly like this (one path per line,
     optional `-` bullet and backticks; put it **last** in the body):
     ```
     Allowed test changes:
     - `backend/tests/unit/test_money.py`
     ```
5. Bug fix: write a failing regression test first, then fix.
6. Forbidden: `skip`, `xfail`, `.only`, `.todo`, `xit`, `xdescribe`, `fit`.
7. Coverage thresholds (80% now) can only go up.

## Enforcement
`scripts/test-guard.sh` runs in CI and fails when:
- an existing test file is modified, deleted or renamed without the label and listing,
- any test is skipped or focused,
- a coverage threshold is lowered or removed,
- a PR doesn't have exactly one of `frontend` / `backend` / `docs`, or changes files outside that owner's area
  (`frontend/`, `backend/`, or no application code for `docs`).

These checks catch mistakes; agents choose labels themselves, so they are not proof against deliberate bypass
(see the README's Guardrails section).

`main` is protected: changes only by PR, all checks green.
