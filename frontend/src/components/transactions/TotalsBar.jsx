import { formatMoney, subtractMoney } from '../../lib/money.js'

export default function TotalsBar({ totals }) {
  const { income, expense, currency } = totals
  const difference = subtractMoney(income, expense)
  const differenceClass = difference.startsWith('-') ? 'text-rose-700' : 'text-emerald-700'

  return (
    <section aria-label="Totals" className="rounded-lg bg-white p-4 shadow-sm">
      <dl className="flex flex-wrap gap-8">
        <div>
          <dt className="text-xs uppercase text-slate-500">Income</dt>
          <dd className="text-lg font-semibold text-slate-900">{formatMoney(income, currency)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-slate-500">Expense</dt>
          <dd className="text-lg font-semibold text-slate-900">{formatMoney(expense, currency)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-slate-500">Difference</dt>
          <dd className={`text-lg font-semibold ${differenceClass}`}>
            {formatMoney(difference, currency)}
          </dd>
        </div>
      </dl>
    </section>
  )
}
