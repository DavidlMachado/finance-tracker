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
- Locally: the engineer before pushing, and the reviewer again.
- CI (GitHub Actions) on every PR and push to `main`: `backend`, `frontend` and `test-guard` jobs. All three are required to merge.

## Rules
1. All tests must pass. A red PR is never merged.
2. New behaviour comes with new tests. Each issue lists the tests it requires.
3. **An old test fails → the new code broke an unrelated feature. Fix the code, not the test.**
4. Existing tests change only for an approved behaviour change:
   - the product owner approves it,
   - the issue and PR get the `behaviour-change` label,
   - the PR body lists each test file under `Allowed test changes:`.
5. Bug fix: write a failing regression test first, then fix.
6. Forbidden: `skip`, `xfail`, `.only`, `.todo`, `xit`, `xdescribe`, `fit`.
7. Coverage thresholds (80% now) can only go up.

## Enforcement
`scripts/test-guard.sh` runs in CI and fails when:
- an existing test file is modified, deleted or renamed without the label and listing,
- any test is skipped or focused,
- a coverage threshold is lowered or removed.

`main` is protected: changes only by PR, all checks green.
