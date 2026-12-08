# API contract

Owned by the orchestrator. Frontend and backend both build against this file.
Engineers: do not edit. Ask on your issue if something must change.

## Conventions
- Base URL: `/api`. JSON everywhere. No auth (local, single-user app).
- **Money:** amounts are **strings** with exactly 2 decimals in responses (`"12.50"`). Requests must send
  strings matching `^\d{1,10}(\.\d{1,2})?$`; JSON numbers are rejected (they are floats).
- **Exchange rates:** strings with up to 8 decimals (`"0.92310000"`).
- **Currencies:** ISO 4217 codes, uppercase (`"EUR"`), limited to the list from `GET /api/currencies`.
- **Dates:** `YYYY-MM-DD`. **Months:** `YYYY-MM`. **Timestamps:** ISO 8601 UTC (`2026-12-08T15:43:39Z`).
- **IDs:** integers.
- **Lists:** `{ "items": [...], "total": n }`; paginated lists accept `?limit=&offset=` (default 50, max 200).
- **Errors:** HTTP status + body
  `{ "error": { "code": "snake_case_code", "message": "Human readable", "details": {} } }`.
  - `400 validation_error`: `details.fields` maps field name → message.
  - `404 not_found`, `409` conflicts (codes per endpoint), `502 rate_provider_unavailable`.
- **Rounding:** base-currency amounts are `amount × exchange_rate`, rounded half-up to 2 decimals.

---

## Health

### `GET /api/health`
200: `{ "status": "ok" }`

---

## Settings

### `GET /api/settings`
200:
```json
{ "base_currency": "EUR" }
```

### `PATCH /api/settings`
Request: `{ "base_currency": "USD" }`
- 200: the updated settings.
- Changing the base currency recalculates `exchange_rate` and `amount_base` of **every** transaction,
  using the historic rate for each transaction's date. **Manual rates are discarded** and replaced by
  automatic ones, because they were relative to the old base currency. All-or-nothing: if any rate can't
  be obtained, nothing changes and the response is `502 rate_provider_unavailable`.
- 400 `validation_error`: unknown currency.

---

## Currencies

### `GET /api/currencies`
200: the supported currencies (the ECB reference list), sorted by code.
```json
{ "items": [ { "code": "EUR", "name": "Euro" }, { "code": "USD", "name": "US Dollar" } ], "total": 31 }
```

---

## Exchange rates

### `GET /api/exchange-rates?from=USD&to=EUR&date=2026-12-05`
All three parameters are required.
200:
```json
{ "from": "USD", "to": "EUR", "date": "2026-12-05", "rate": "0.92310000", "rate_date": "2026-12-05", "source": "ecb" }
```
- `rate_date` is the ECB publication date actually used: the last one **on or before** `date`
  (weekends and holidays use the previous business day). Dates after the latest publication use the latest.
- `from == to` → `rate` `"1.00000000"`, `source` `"identity"`.
- Rates are cached in the database; the provider is called only for a `(from, to, date)` not cached yet.
- 400 `validation_error`: unsupported currency or malformed date. 502 `rate_provider_unavailable`: not cached
  and the provider can't be reached. The frontend then lets the user type a rate.

---

## Categories

A category has a `kind` (`expense` or `income`) and at most one parent. Only top-level categories can have
subcategories (two levels max).

### Category object
```json
{ "id": 3, "name": "Housing", "kind": "expense", "parent_id": null }
```

### `GET /api/categories?kind=expense`
`kind` is optional (both kinds when omitted). Returns top-level categories, each with its `children`,
both sorted by name (case-insensitive). Not paginated.
```json
{
  "items": [
    { "id": 3, "name": "Housing", "kind": "expense", "parent_id": null,
      "children": [ { "id": 14, "name": "Rent", "kind": "expense", "parent_id": 3 } ] }
  ],
  "total": 13
}
```
`total` counts top-level categories.

### `POST /api/categories`
Request: `{ "name": "Rent", "kind": "expense", "parent_id": 3 }` (`parent_id` optional)
- 201: the category object.
- `name` is trimmed, 1–50 characters.
- 400 `validation_error`: bad name or kind.
- 400 `invalid_parent`: parent doesn't exist, is a subcategory, or has a different `kind`.
- 409 `duplicate_name`: a sibling (same parent and kind) already has that name, case-insensitive.

### `PATCH /api/categories/{id}`
Request: `{ "name": "Home" }`. Only renaming is supported in milestone 1.
- 200: the category object. Same name rules and errors as `POST`. 404 if missing.

### `DELETE /api/categories/{id}?move_to={other_id}`
Deletes permanently.
- 204 on success.
- 409 `has_subcategories`: delete or empty the subcategories first.
  `details: { "subcategory_count": 2 }`
- 409 `category_in_use`: it has transactions and no `move_to` was given.
  `details: { "transaction_count": 12 }`
- With `move_to`: all its transactions move to that category first, then it is deleted.
  400 `invalid_move_target`: target doesn't exist, is the same category, or has a different `kind`.
- 404 if missing.

### Default categories
On startup, if **no categories exist**, the backend creates:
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
- `category_id` of a top-level category also includes its subcategories.
- Sorted by `date` descending, then `id` descending.
200:
```json
{
  "items": [ ],
  "total": 87,
  "totals": { "income": "2500.00", "expense": "1320.45", "currency": "EUR" }
}
```
`totals` sums `amount_base` over **all** matching transactions (not just the page), in the base currency.
400 `validation_error` for malformed filters.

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
- `currency` optional, defaults to the base currency. `notes` optional (max 1000). `description` trimmed, 1–200.
- `amount` > 0. `date` can be any valid date (future dates allowed).
- `exchange_rate` optional, > 0. When given, it is stored as a manual rate (`rate_is_manual: true`);
  otherwise the rate for `(currency → base, date)` is looked up as in `GET /api/exchange-rates`.
- 201: the transaction.
- 400 `validation_error`; 400 `category_type_mismatch` (category kind ≠ transaction type);
  404 `not_found` if `category_id` doesn't exist; 502 `rate_provider_unavailable` (no manual rate given and
  none available). The frontend should then offer a manual rate field.

### `PATCH /api/transactions/{id}`
Any subset of the `POST` fields. Same validation.
- If `currency` or `date` changes and `exchange_rate` is not in the request, the rate is looked up again
  automatically (`rate_is_manual` becomes `false`).
- `"exchange_rate": null` switches back to the automatic rate.
- `amount_base` is always recalculated.
- 200: the transaction. 404 if missing.

### `DELETE /api/transactions/{id}`
Deletes **permanently** (no recycle bin). The frontend must ask for confirmation first.
- 204. 404 if missing.
