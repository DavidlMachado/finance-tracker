# API contract

Owned by the orchestrator. Frontend and backend both build against this file.
Engineers: do not edit. Ask on your issue if something must change.

## Conventions
- Base URL: `/api`. JSON everywhere. No auth (local, single-user app).
- **Money:** amounts are **strings**. Responses always have exactly 2 decimals (`"12.50"`). Requests must
  match `^\d{1,10}(\.\d{1,2})?$`. JSON numbers are rejected (they are floats). Every currency, JPY
  included, uses 2 decimals in this API.
- **Exchange rates:** strings. Responses always have 8 decimals (`"0.92310000"`). Requests must match
  `^\d{1,6}(\.\d{1,8})?$` and be > 0; more than 8 decimals is rejected, never rounded. (Max 999999.99999999:
  with 10-digit amounts this keeps `amount_base` within its column.)
  A rate always means **1 unit of the transaction's currency = `rate` units of the base currency**
  (the UI shows "1 USD = 0.9231 EUR").
- **Currencies:** ISO 4217 codes, uppercase, from the fixed list in `GET /api/currencies`.
- **Retired currencies:** a currency replaced by the euro (today only `BGN`, retired on `2026-01-01`).
  It stays valid for dates **before** its `retired_on`. For any date on or after it, or as the base
  currency, the API answers `400 currency_retired` with
  `details: { "currency": "BGN", "retired_on": "2026-01-01", "replacement": "EUR" }`.
  This check runs before any rate lookup.
- **Dates:** `YYYY-MM-DD`. **Months:** `YYYY-MM`. **Timestamps:** ISO 8601 UTC (`2026-12-08T15:43:39Z`).
- **IDs:** integers.
- **Request bodies are strict:** unknown fields → `400 validation_error`. Strings are trimmed; an empty
  optional string (e.g. `notes: ""`) is stored as `null`. In `POST` bodies, `null` for an optional field means
  the same as omitting it; `null` for a required field → 400. A `PATCH` body with no fields (`{}`) → 400.
- **Lists:** `{ "items": [...], "total": n }`. Paginated lists accept `limit` (1–200, default 50) and
  `offset` (≥ 0, default 0); values out of range → `400 validation_error` (never clamped). An `offset` past
  the end returns empty `items` with the real `total`.
- **Errors:** every error, including unknown routes (404) and wrong methods (405), uses
  `{ "error": { "code": "snake_case_code", "message": "Human readable", "details": {} } }`.
  - `400 validation_error`: `details.fields` maps field name → message. FastAPI's default 422 responses
    must be converted to this.
  - `404 not_found`: the resource in the URL doesn't exist.
  - `409`: conflicts, codes per endpoint.
  - `502 rate_unavailable`: no exchange rate could be obtained; `details.reason` is
    `"provider_unreachable"` or `"no_rate_for_date"` (e.g. dates before 1999-01-04). The frontend reacts by
    offering a manual rate field.
- **Rounding:** `amount_base = amount × exchange_rate`, rounded half-up to 2 decimals.
  Cross rates (neither side EUR) are computed from the ECB EUR rates and rounded half-up to 8 decimals.
- **Storage hints (backend):** `amount NUMERIC(14,2)`, `exchange_rate NUMERIC(18,8)`,
  `amount_base NUMERIC(20,2)` (a weak base currency like JPY can make it much larger than `amount`).

---

## Health

### `GET /api/health`
200: `{ "status": "ok" }`

---

## Settings

### `GET /api/settings`
200: `{ "base_currency": "EUR" }`

### `PATCH /api/settings`
Request: `{ "base_currency": "USD" }` (required).
- 200: the updated settings. Same currency as now → 200, nothing changes.
- Every transaction's `exchange_rate` and `amount_base` are recalculated for the new base. Rules are applied
  **in this order; the first that matches wins**:
  1. `currency` equals the new base → rate `1`, `rate_is_manual: false` (even if it had a manual rate).
  2. manual rate → kept and converted: `new_rate = manual_rate × rate(old base → new base, date)`, rounded
     half-up to 8 decimals, still `rate_is_manual: true`. The user's manual information is preserved.
  3. automatic rate → looked up again for `(currency → new base, date)`.
  Then `amount_base` is recomputed from the new rate.
- All-or-nothing: if any needed rate is unavailable, nothing changes → `502 rate_unavailable`. If a converted
  rate would exceed the maximum rate, nothing changes → 400 `validation_error`.
- 400 `validation_error`: unknown currency. 400 `currency_retired`: a retired currency (e.g. `BGN`) can't be the base.

---

## Currencies

### `GET /api/currencies`
200: the fixed list of ECB reference currencies (hardcoded in the backend), sorted by code.
```json
{ "items": [ { "code": "AUD", "name": "Australian Dollar", "retired_on": null },
             { "code": "BGN", "name": "Bulgarian Lev", "retired_on": "2026-01-01" } ], "total": 31 }
```
Codes: AUD, BGN, BRL, CAD, CHF, CNY, CZK, DKK, EUR, GBP, HKD, HUF, IDR, ILS, INR, ISK, JPY, KRW, MXN,
MYR, NOK, NZD, PHP, PLN, RON, SEK, SGD, THB, TRY, USD, ZAR.
`retired_on` is `null` for every code except `BGN` (`"2026-01-01"`). The frontend uses it to warn before
sending, and doesn't offer retired currencies as the base currency.

---

## Exchange rates

### `GET /api/exchange-rates?from=USD&to=EUR&date=2026-12-05`
All three parameters are required.
200:
```json
{ "from": "USD", "to": "EUR", "date": "2026-12-05", "rate": "0.92310000", "rate_date": "2026-12-05", "source": "ecb" }
```
- `rate_date` is the ECB publication actually used: the latest one **on or before** `date`
  (weekends and holidays use the previous business day; future dates use the newest publication).
- `from == to` → `rate` `"1.00000000"`, `rate_date` = `date`, `source` `"identity"`.
- 400 `validation_error`: unsupported currency or malformed date. 400 `currency_retired`: `from` or `to` is
  retired and `date` is on or after its `retired_on`. 502 `rate_unavailable`.

**Caching (backend).** The ECB publishes once per business day, around 16:00 CET; past publications never
change.
- Store publications keyed by `(from, to, rate_date)`.
- A lookup for `date` D may be answered from the cache only if D is **before today (UTC)** and the cache
  already knows which publication answers D (store the mapping `D → rate_date` only when D < today).
- For today or a future date, always ask the provider (then fall back to the newest cached publication
  ≤ D only if the provider is unreachable).
- For a past date with no cached mapping while the provider is unreachable: no fallback → `502 rate_unavailable`.
- Never store a rate under a date it wasn't published for.

---

## Categories

A category has a `kind` (`expense` or `income`) and at most one parent. Only top-level categories can have
subcategories (two levels max).

### Category object
```json
{ "id": 3, "name": "Housing", "kind": "expense", "parent_id": null }
```

### `GET /api/categories?kind=expense`
`kind` is optional (both kinds when omitted). Returns top-level categories, each with `children`. Both
levels are sorted by name (case-insensitive), ties by `id`. The frontend shows them in this order.
Not paginated; `total` counts top-level categories.
```json
{
  "items": [
    { "id": 3, "name": "Housing", "kind": "expense", "parent_id": null,
      "children": [ { "id": 14, "name": "Rent", "kind": "expense", "parent_id": 3 } ] }
  ],
  "total": 13
}
```

### `POST /api/categories`
Request: `{ "name": "Rent", "kind": "expense", "parent_id": 3 }`. `name` and `kind` required,
`parent_id` optional.
- 201: the category object.
- `name`: trimmed, 1–50 characters.
- 400 `validation_error`: bad name or kind.
- 400 `invalid_parent`: the parent doesn't exist, is a subcategory, or has a different `kind`.
- 409 `duplicate_name`: a sibling (same parent, or both top-level with the same kind) already has that
  name, case-insensitive. Hint: a unique index on `(kind, COALESCE(parent_id, 0), lower(name))`; a plain
  unique index doesn't work because PostgreSQL treats NULL `parent_id`s as distinct.

### `PATCH /api/categories/{id}`
Request: `{ "name": "Home" }`. `name` is required and is the only field allowed; `kind`, `parent_id` or an
empty body → 400 `validation_error`.
- 200: the category object. Same name rules and errors as `POST`. 404 if missing.

### `DELETE /api/categories/{id}?move_to={other_id}`
Deletes permanently. Checks, in this order:
1. 404 if missing.
2. 409 `has_subcategories`: delete its subcategories first. `details: { "subcategory_count": 2 }`
3. If `move_to` is given, it must be a different, existing category of the same `kind`, otherwise
   400 `invalid_move_target`. It is validated even when there's nothing to move.
4. 409 `category_in_use`: it has transactions and no `move_to`. `details: { "transaction_count": 12 }`
5. Transactions move to `move_to` (if any), then the category is deleted → 204.

### Default categories
At startup, if the categories table is **empty**, the backend creates:
- expense: Housing, Utilities, Groceries, Restaurants, Transport, Leisure, Health, Shopping, Subscriptions,
  Education, Travel, Gifts, Other
- income: Salary, Freelance, Refunds, Gifts, Other

---

## Transactions

### Transaction object
```json
{
  "id": 42,
  "type": "expense",
  "amount": "12.50",
  "currency": "USD",
  "date": "2026-12-05",
  "category": { "id": 14, "name": "Rent", "parent": { "id": 3, "name": "Housing" } },
  "description": "Netflix",
  "notes": null,
  "exchange_rate": "0.92310000",
  "rate_is_manual": false,
  "amount_base": "11.54",
  "base_currency": "EUR",
  "created_at": "2026-12-08T15:43:39Z",
  "updated_at": "2026-12-08T15:43:39Z"
}
```
`category.parent` is `null` for a top-level category.

### `GET /api/transactions`
Query (all optional): `month=YYYY-MM`, `type=expense|income`, `category_id`, `limit`, `offset`.
- `category_id` of a top-level category also includes its subcategories. An unknown `category_id` →
  400 `validation_error`. Malformed filters (bad month, type, non-integer id) → 400 `validation_error`.
- Sorted by `date` descending, then `id` descending.

200:
```json
{
  "items": [ ],
  "total": 87,
  "totals": { "income": "2500.00", "expense": "1320.45", "currency": "EUR" }
}
```
`totals` sums `amount_base` over **all** matching transactions (not just the page), in the base currency;
`"0.00"` when nothing matches.

### `GET /api/transactions/{id}`
200: the transaction. 404 if missing.

### `POST /api/transactions`
Request:
```json
{
  "type": "expense",
  "amount": "12.50",
  "currency": "USD",
  "date": "2026-12-05",
  "category_id": 14,
  "description": "Netflix",
  "notes": "optional",
  "exchange_rate": "0.9231"
}
```
- **Required:** `type`, `amount`, `date`, `category_id`, `description`.
- **Optional:** `currency` (defaults to the base currency), `notes` (max 1000), `exchange_rate`.
- `description`: trimmed, 1–200 characters. `amount` > 0. `date`: any valid date (future dates allowed).
- `exchange_rate`: when given, it's stored as manual (`rate_is_manual: true`). If `currency` equals the base
  currency, it must be omitted or numerically 1 (`"1"`, `"1.00000000"`); it's then stored as rate 1,
  **automatic**. Any other value → 400 `validation_error`. When omitted, the rate is looked up as in
  `GET /api/exchange-rates`.
- **Frontend rule:** send `exchange_rate` only when the user typed a rate; otherwise omit it.
- 201: the transaction.
- 400 `validation_error`; 400 `invalid_category` (`category_id` doesn't exist);
  400 `category_type_mismatch` (the category's kind ≠ `type`); 400 `currency_retired` (`currency` retired on or
  before `date`, even with a manual rate); 502 `rate_unavailable` (no manual rate given).

### `PATCH /api/transactions/{id}`
Any subset of the `POST` fields.
- An **absent** field is unchanged. Only `notes` and `exchange_rate` may be `null`: `notes: null` clears the
  notes, `exchange_rate: null` switches to the automatic rate. `null` for any other field → 400.
- Validation runs on the **merged** record. E.g. changing only `type` to `income` while the category is an
  expense category → 400 `category_type_mismatch`.
- "Changes" means **the new value differs from the stored one**; sending a field with its current value
  changes nothing.
- Rate rules:
  - `exchange_rate` in the request with a value → that manual rate is stored (same rules as `POST`).
  - `exchange_rate: null` → back to the automatic rate for the (merged) currency and date.
  - `exchange_rate` absent and `currency` or `date` changes → the rate is looked up again automatically
    (`rate_is_manual` becomes `false`).
  - `exchange_rate` absent and neither changes → the current rate, manual or automatic, is kept.
- **Frontend rule:** an edit form sends `exchange_rate` only if the user typed or changed the rate, `null` if
  they chose "use automatic rate", and omits it otherwise.
- `amount_base` is always recalculated.
- 200: the transaction. 404 if missing. Other errors as `POST`.

### `DELETE /api/transactions/{id}`
Deletes **permanently** (no recycle bin). The frontend must ask "are you sure?" first.
- 204. 404 if missing.
