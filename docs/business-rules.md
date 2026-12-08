# Business rules

Owned by the orchestrator. Agreed with the product owner on 2026-12-08.

## Currency
- One **base currency** (default `EUR`, changeable in settings). All totals, budgets and charts are shown in it.
- Every transaction stores: `amount` + `currency` (original), the `exchange_rate` to the base currency **on the transaction date**, and `amount_base`. The rate is stored, so past months never change when rates move.
- If the base currency changes, `amount_base` is recalculated for all transactions with the historic rates. Manual rates are kept and converted to the new base with that day's rate between the old and new base currencies. All-or-nothing: if any rate is unavailable, the change is refused.
- Exchange rates: ECB daily rates via frankfurter.app, cached in the database. Weekend/holiday dates use the last available rate; future dates use the latest. Manual rate override is allowed per transaction, and the user is offered one when no rate is available.
- Supported currencies: the ECB reference list (about 30, e.g. EUR, USD, GBP, CHF, JPY, BRL).
- **Retired currencies** (replaced by the euro): today only BGN, from 2026-01-01. They can be used only for
  transactions dated before that day ("Bulgaria uses the euro since 2026-01-01; record it in EUR"), and never
  as the base currency. Old transactions keep working, including when the base currency changes.
  Decided with the product owner on 2026-12-08.
- Money is never a float (see CLAUDE.md).

## Categories
- Two kinds: `expense` and `income`, kept separate.
- Two levels max: category → subcategories (Housing → Rent, Electricity).
- A transaction can belong to a category or a subcategory.
- Totals for a category include its subcategories; charts can drill down.
- Renaming is always allowed. Deleting a category with transactions, recurring rules or budgets is refused until they are moved (the API offers "move to category X", same kind only).
- A category with subcategories can't be deleted until its subcategories are deleted.
- Subcategory names are unique within their parent; top-level names are unique per kind (case-insensitive).
- Default categories are created at startup whenever there are no categories at all (normally only on the first start).
- Default expense categories: Housing, Utilities, Groceries, Restaurants, Transport, Leisure, Health, Shopping, Subscriptions, Education, Travel, Gifts, Other.
- Default income categories: Salary, Freelance, Refunds, Gifts, Other.

## Transactions
- Fields: type (`income`/`expense`), amount (> 0), currency, date, category, description, optional notes.
- Optional link to the recurring rule that generated it (milestone 2).
- The category's kind must match the transaction type (an expense can't go in "Salary").
- Future dates are allowed.
- **Deleting is permanent** (no recycle bin), always after an "are you sure?" confirmation.
- The list filters by month, type and category (a parent category includes its subcategories), and shows income and expense totals in the base currency for everything that matches. Search by description comes later (milestone 5).
- Investment contributions are **not** expenses (they are savings; see Investments).

## Recurring expenses (and income)
- Rule: amount, currency, category, description, frequency (`monthly` or `yearly`), day of month (1-31; clamped to the last day of short months), start date, optional end date, active flag.
- The backend **generates the real transaction** when its date arrives (on startup and daily), never twice for the same rule and period, and catches up missed periods.
- Editing a rule affects only future transactions. Deleting a rule keeps past transactions.
- "Fixed costs per month" = sum of active monthly rules + yearly rules / 12, in base currency.

## Budgets (milestone 3)
- Monthly limit on a category or subcategory, in base currency.
- A budget on a parent category counts all its subcategories.
- A budget repeats every month until changed. Changes apply from a given month onward; past months keep the value that applied then.
- Status: `ok` (< 80%), `warning` (80-100%), `over` (> 100%). Shown as green / orange / red progress bars.
- Warnings appear on the dashboard and when adding an expense that would cross 80% or 100%.
- Recurring transactions count like any other.

## Statistics (milestone 3)
- Spending by category for a month (donut, drill-down to subcategories).
- Income vs expenses, last 12 months (bars).
- Savings rate = (income - expenses) / income for the period (undefined if income = 0).
- Fixed (from recurring rules) vs variable spending.
- Top categories and change vs previous month.

## Investments (milestone 4)
- Holding: name, optional ticker, asset type (`stock`, `etf`, `crypto`, `savings`, `bond`, `other`), currency.
- Operations: buy / sell with quantity, unit price, fees, date. Dividends/interest as income operations.
- Average cost method for cost basis; realised gain on sell, unrealised gain on current value.
- Prices: automatic (Yahoo Finance via `yfinance` for stocks/ETFs, CoinGecko for crypto), cached; manual price allowed for anything (manual wins until a newer automatic price).
- Values in the asset's currency, converted to base at today's rate.
- Allocation by asset type and value over time.

## Later (milestone 5)
- Net worth, CSV import of bank statements, "safe to spend" for the rest of the month, search by description, authentication for online use.
