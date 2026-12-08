import { useId, useState } from 'react'

export default function MoveTransactionsDialog({
  open,
  category,
  transactionCount,
  options,
  onConfirm,
  onCancel,
  busy = false,
  error = null,
}) {
  const titleId = useId()
  const descriptionId = useId()
  const selectId = useId()
  const [selected, setSelected] = useState('')
  // Selection resets whenever the dialog opens or the category changes.
  const resetKey = open ? String(category?.id) : null
  const [lastResetKey, setLastResetKey] = useState(resetKey)
  if (resetKey !== lastResetKey) {
    setLastResetKey(resetKey)
    setSelected('')
  }

  if (!open) return null

  const noun = transactionCount === 1 ? 'transaction' : 'transactions'

  function handleKeyDown(event) {
    if (event.key === 'Escape' && !busy) {
      onCancel()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onKeyDown={handleKeyDown}
        className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl"
      >
        <h2 id={titleId} className="text-lg font-semibold text-slate-900">
          {`Move transactions from ${category.name}?`}
        </h2>
        <p id={descriptionId} className="mt-2 text-sm text-slate-600">
          {`Move its ${transactionCount} ${noun} to… Then the category will be deleted.`}
        </p>

        <label htmlFor={selectId} className="mt-4 block text-sm text-slate-700">
          Move to
        </label>
        <select
          id={selectId}
          value={selected}
          disabled={busy}
          onChange={(event) => setSelected(event.target.value)}
          className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 text-sm disabled:opacity-50"
        >
          <option value="">Choose a category…</option>
          {options.map((option) => (
            <option key={option.id} value={String(option.id)}>
              {`${'  '.repeat(option.depth)}${option.name}`}
            </option>
          ))}
        </select>

        {error && (
          <p role="alert" className="mt-3 text-sm text-rose-700">
            {error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            autoFocus
            disabled={busy}
            onClick={onCancel}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || selected === ''}
            onClick={() => onConfirm(Number(selected))}
            className="rounded-md bg-rose-700 px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            Move and delete
          </button>
        </div>
      </div>
    </div>
  )
}
