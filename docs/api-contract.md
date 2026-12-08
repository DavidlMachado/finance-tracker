# API contract

Owned by the orchestrator. Frontend and backend both build against this file.
Engineers: do not edit. Ask on your issue if something must change.

## Conventions
- Base URL: `/api`. JSON everywhere. No auth (local app).
- Money: amounts are **strings** with 2 decimals (`"12.50"`); quantities/prices for investments up to 8 decimals. Currency codes are ISO 4217 (`"EUR"`).
- Dates: `YYYY-MM-DD`. Timestamps: ISO 8601 UTC.
- IDs: integers.
- Lists: `{ "items": [...], "total": n }` with `?limit=&offset=`.
- Errors: HTTP status + `{ "error": { "code": "snake_case_code", "message": "Human readable", "details": {} } }`.
  - 400 `validation_error`, 404 `not_found`, 409 `conflict`.

## Endpoints

### `GET /api/health`
200: `{ "status": "ok" }`

_Milestone 1 endpoints are added before its issues are created._
