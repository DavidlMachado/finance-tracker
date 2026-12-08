import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import CategoryNameForm from '../components/categories/CategoryNameForm.jsx'
import CategoryTree from '../components/categories/CategoryTree.jsx'
import MoveTransactionsDialog from '../components/categories/MoveTransactionsDialog.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import { ApiError } from '../api/client.js'
import { createCategory, deleteCategory, listCategories, renameCategory } from '../api/categories.js'
import { flattenCategories } from '../lib/categories.js'
import { categoryErrorMessage } from '../lib/categoryErrors.js'

const TABS = [
  { kind: 'expense', label: 'Expenses' },
  { kind: 'income', label: 'Income' },
]

// The URL query is the source of truth for the active kind: ?kind=income, otherwise expense.
function parseKind(value) {
  return value === 'income' ? 'income' : 'expense'
}

export default function CategoriesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const kind = parseKind(searchParams.get('kind'))
  const activeTab = TABS.find((tab) => tab.kind === kind)

  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState({ key: null, status: 'loading', items: null, error: null })
  const [pageError, setPageError] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [moveTarget, setMoveTarget] = useState(null) // { category, transactionCount } or null
  const [moving, setMoving] = useState(false)
  const [moveError, setMoveError] = useState(null)

  const key = `${kind}|${reloadKey}`
  const status = result.key === key ? result.status : 'loading'
  const items = status === 'ready' ? result.items : []

  useEffect(() => {
    const controller = new AbortController()
    const resultKey = `${kind}|${reloadKey}`
    listCategories({ kind }, { signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return
        setResult({ key: resultKey, status: 'ready', items: response.items, error: null })
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        setResult({ key: resultKey, status: 'error', items: null, error })
      })
    return () => controller.abort()
  }, [kind, reloadKey])

  function reload() {
    setReloadKey((current) => current + 1)
  }

  function handleKindChange(next) {
    setPageError(null)
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev)
      if (next === 'income') {
        params.set('kind', 'income')
      } else {
        params.delete('kind')
      }
      return params
    })
  }

  function addTopLevel(name) {
    setPageError(null)
    return createCategory({ name, kind }).then(reload)
  }

  async function addSubcategory(parent, name) {
    setPageError(null)
    await createCategory({ name, kind, parentId: parent.id })
    reload()
  }

  async function renameItem(category, name) {
    setPageError(null)
    await renameCategory(category.id, name)
    reload()
  }

  function handleDelete(category) {
    setPageError(null)
    setPendingDelete(category)
  }

  async function handleConfirmDelete() {
    const category = pendingDelete
    setDeleting(true)
    try {
      await deleteCategory(category.id)
      setPendingDelete(null)
      reload()
    } catch (error) {
      setPendingDelete(null)
      if (error instanceof ApiError && error.code === 'category_in_use') {
        setMoveError(null)
        setMoveTarget({ category, transactionCount: error.details.transaction_count })
        return
      }
      setPageError(`Can't delete "${category.name}": ${categoryErrorMessage(error)}`)
      if (error instanceof ApiError && error.code === 'not_found') reload()
    } finally {
      setDeleting(false)
    }
  }

  async function handleConfirmMove(targetId) {
    const category = moveTarget.category
    setMoving(true)
    setMoveError(null)
    try {
      await deleteCategory(category.id, { moveTo: targetId })
      setMoveTarget(null)
      reload()
    } catch (error) {
      setMoveError(categoryErrorMessage(error))
    } finally {
      setMoving(false)
    }
  }

  function handleCancelMove() {
    setMoveTarget(null)
    setMoveError(null)
  }

  return (
    <section className="p-4">
      <h2 className="text-xl font-semibold text-slate-900">Categories</h2>

      <div role="tablist" aria-label="Category kind" className="mt-4 flex gap-2 border-b border-slate-200">
        {TABS.map((tab) => {
          const selected = tab.kind === kind
          return (
            <button
              key={tab.kind}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => handleKindChange(tab.kind)}
              className={
                selected
                  ? 'border-b-2 border-slate-900 px-3 py-2 text-sm font-medium text-slate-900'
                  : 'px-3 py-2 text-sm text-slate-600'
              }
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      <div role="tabpanel" aria-label={activeTab.label} className="mt-4 space-y-4">
        {pageError ? (
          <div role="alert" className="text-sm text-rose-700">
            {pageError}
          </div>
        ) : null}

        <CategoryNameForm
          label="New category"
          submitLabel="Add category"
          resetOnSuccess
          onSubmit={addTopLevel}
        />

        {status === 'loading' ? (
          <p role="status" className="text-sm text-slate-600">
            Loading…
          </p>
        ) : null}

        {status === 'error' ? (
          <div role="alert" className="flex items-center gap-3 text-sm text-rose-700">
            <span>Couldn't load categories: {result.error.message}</span>
            <button
              type="button"
              onClick={reload}
              className="rounded-md border border-slate-300 px-3 py-1 text-slate-700"
            >
              Try again
            </button>
          </div>
        ) : null}

        {status === 'ready' ? (
          <CategoryTree
            categories={items}
            onAddSubcategory={addSubcategory}
            onRename={renameItem}
            onDelete={handleDelete}
          />
        ) : null}
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete category?"
        message={
          pendingDelete
            ? `Are you sure you want to delete "${pendingDelete.name}"? This can't be undone.`
            : ''
        }
        confirmLabel="Delete"
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />

      <MoveTransactionsDialog
        open={moveTarget !== null}
        category={moveTarget?.category ?? null}
        transactionCount={moveTarget?.transactionCount ?? 0}
        options={flattenCategories(items).filter((option) => option.id !== moveTarget?.category.id)}
        busy={moving}
        error={moveError}
        onConfirm={handleConfirmMove}
        onCancel={handleCancelMove}
      />
    </section>
  )
}
