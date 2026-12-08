import { formatMoney } from '../../lib/money.js'
import { formatDate } from '../../lib/dates.js'
import { categoryLabel } from '../../lib/categories.js'

export default function TransactionRow({ transaction, onDelete }) {
  const { type, date, description, category, amount, currency, amount_base, base_currency } =
    transaction
  const amountClass = type === 'income' ? 'text-emerald-700' : 'text-rose-700'

  return (
    <tr data-type={type}>
      <td className="px-3 py-2 text-sm text-slate-700">{formatDate(date)}</td>
      <td className="px-3 py-2 text-sm text-slate-900">{description}</td>
      <td className="px-3 py-2 text-sm text-slate-700">{categoryLabel(category)}</td>
      <td className="px-3 py-2 text-right text-sm">
        <span className={amountClass}>
          <span className="sr-only">{type === 'income' ? 'Income' : 'Expense'}: </span>
          {formatMoney(amount, currency)}
        </span>
        {currency !== base_currency ? (
          <span className="block text-xs text-slate-500" data-testid="amount-base">
            ≈ {formatMoney(amount_base, base_currency)}
          </span>
        ) : null}
      </td>
      <td className="px-3 py-2 text-right text-sm">
        <button
          type="button"
          onClick={() => onDelete(transaction)}
          aria-label={`Delete ${description}`}
          className="text-slate-600 underline hover:text-slate-900"
        >
          Delete
        </button>
      </td>
    </tr>
  )
}
