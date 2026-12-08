import { useState } from 'react'
import { validateCategoryName } from '../../lib/categories.js'
import { categoryErrorMessage } from '../../lib/categoryErrors.js'

export default function CategoryNameForm({
  label,
  submitLabel,
  initialValue = '',
  onSubmit,
  onCancel,
  resetOnSuccess = false,
}) {
  const [value, setValue] = useState(initialValue)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const message = validateCategoryName(value)
    if (message) {
      setError(message)
      return
    }

    setBusy(true)
    try {
      await onSubmit(value.trim())
      setError(null)
      if (resetOnSuccess) setValue('')
    } catch (err) {
      setError(categoryErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function handleChange(event) {
    setValue(event.target.value)
    setError(null)
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      onCancel?.()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm text-slate-700">
          {label}{' '}
          <input
            type="text"
            value={value}
            disabled={busy}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            className="ml-1 rounded-md border border-slate-300 px-2 py-1 text-sm disabled:opacity-50"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-slate-900 px-3 py-1 text-sm text-white disabled:opacity-50"
        >
          {submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-md border border-slate-300 px-3 py-1 text-sm disabled:opacity-50"
          >
            Cancel
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
    </form>
  )
}
