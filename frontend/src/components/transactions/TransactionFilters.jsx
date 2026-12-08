import { currentMonth } from '../../lib/dates.js'
import { findCategory, flattenCategories } from '../../lib/categories.js'

const TYPE_OPTIONS = [
  { value: '', label: 'All types' },
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
]

const GROUP_LABELS = { expense: 'Expense', income: 'Income' }

export default function TransactionFilters({ value, categories, onChange }) {
  const { month, type, categoryId } = value

  function handleMonthChange(event) {
    if (!event.target.value) return
    onChange({ ...value, month: event.target.value })
  }

  function handleAllMonthsChange(event) {
    onChange({ ...value, month: event.target.checked ? null : currentMonth() })
  }

  function handleTypeChange(event) {
    const nextType = event.target.value
    const next = { ...value, type: nextType }
    if (categoryId !== null && nextType) {
      const selected = findCategory(categories, categoryId)
      if (selected && selected.kind !== nextType) {
        next.categoryId = null
      }
    }
    onChange(next)
  }

  function handleCategoryChange(event) {
    onChange({ ...value, categoryId: event.target.value ? Number(event.target.value) : null })
  }

  const visibleCategories = flattenCategories(categories).filter(
    (category) => !type || category.kind === type,
  )
  const groups = ['expense', 'income']
    .map((kind) => ({
      kind,
      options: visibleCategories.filter((category) => category.kind === kind),
    }))
    .filter((group) => group.options.length > 0)

  return (
    <div className="flex flex-wrap items-end gap-4 text-sm text-slate-700">
      <label className="flex flex-col gap-1">
        Month
        <input
          type="month"
          value={month ?? ''}
          disabled={month === null}
          onChange={handleMonthChange}
          className="rounded-md border border-slate-300 px-2 py-1"
        />
      </label>
      <label className="flex items-center gap-2 pb-1">
        <input type="checkbox" checked={month === null} onChange={handleAllMonthsChange} />
        All months
      </label>
      <label className="flex flex-col gap-1">
        Type
        <select
          value={type}
          onChange={handleTypeChange}
          className="rounded-md border border-slate-300 px-2 py-1"
        >
          {TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        Category
        <select
          value={categoryId === null ? '' : String(categoryId)}
          onChange={handleCategoryChange}
          className="rounded-md border border-slate-300 px-2 py-1"
        >
          <option value="">All categories</option>
          {groups.map((group) => (
            <optgroup key={group.kind} label={GROUP_LABELS[group.kind]}>
              {group.options.map((category) => (
                <option key={category.id} value={String(category.id)}>
                  {category.depth === 0 ? category.name : `  ${category.name}`}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
    </div>
  )
}
