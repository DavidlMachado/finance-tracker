import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import Pagination from '../components/transactions/Pagination.jsx'
import TotalsBar from '../components/transactions/TotalsBar.jsx'
import TransactionFilters from '../components/transactions/TransactionFilters.jsx'
import TransactionTable from '../components/transactions/TransactionTable.jsx'
import { ApiError } from '../api/client.js'
import { listCategories } from '../api/categories.js'
import { deleteTransaction, listTransactions } from '../api/transactions.js'
import { currentMonth, isValidMonth } from '../lib/dates.js'

const PAGE_SIZE = 50

// The URL query is the source of truth for the filters and the page.
function parseMonth(value) {
  if (value === 'all') return null
  return isValidMonth(value) ? value : currentMonth()
}

function parsePositiveInteger(value) {
  if (value === null || !/^\d+$/.test(value)) return null
  const number = Number(value)
  return number >= 1 ? number : null
}

function parseType(value) {
  return value === 'expense' || value === 'income' ? value : ''
}

function setParam(params, name, value) {
  if (value === null || value === '') {
    params.delete(name)
  } else {
    params.set(name, value)
  }
  return params
}

function withPage(params, page) {
  return setParam(params, 'page', page > 1 ? String(page) : null)
}

// Identifies one transactions request, so stale results can be told apart from current ones.
function requestKey(month, type, categoryId, offset, reloadKey) {
  return [month, type, categoryId, offset, reloadKey].join('|')
}

export default function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const month = parseMonth(searchParams.get('month'))
  const type = parseType(searchParams.get('type'))
  const categoryId = parsePositiveInteger(searchParams.get('category'))
  const page = parsePositiveInteger(searchParams.get('page')) ?? 1
  const offset = (page - 1) * PAGE_SIZE

  const [categories, setCategories] = useState([])
  const [categoriesFailed, setCategoriesFailed] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState({ key: null, status: 'loading', data: null, error: null })
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)

  const key = requestKey(month, type, categoryId, offset, reloadKey)
  const status = result.key === key ? result.status : 'loading'
  const data = result.data

  useEffect(() => {
    let ignore = false
    listCategories()
      .then((response) => {
        if (!ignore) setCategories(response.items)
      })
      .catch(() => {
        if (!ignore) setCategoriesFailed(true)
      })
    return () => {
      ignore = true
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const resultKey = requestKey(month, type, categoryId, offset, reloadKey)
    listTransactions(
      {
        month: month ?? undefined,
        type: type || undefined,
        categoryId: categoryId ?? undefined,
        limit: PAGE_SIZE,
        offset,
      },
      { signal: controller.signal },
    )
      .then((response) => {
        if (controller.signal.aborted) return
        setResult({ key: resultKey, status: 'ready', data: response, error: null })
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        setResult({ key: resultKey, status: 'error', data: null, error })
      })
    return () => controller.abort()
  }, [month, type, categoryId, offset, reloadKey])

  // Deleting the last row of the last page: move back to the new last page.
  useEffect(() => {
    if (status !== 'ready') return
    if (data.items.length === 0 && data.total > 0 && page > 1) {
      const lastPage = Math.ceil(data.total / PAGE_SIZE)
      setSearchParams((prev) => withPage(new URLSearchParams(prev), lastPage), { replace: true })
    }
  }, [status, data, page, setSearchParams])

  function handleFiltersChange(next) {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev)
      if (next.month === null) {
        params.set('month', 'all')
      } else if (next.month === currentMonth()) {
        params.delete('month')
      } else {
        params.set('month', next.month)
      }
      setParam(params, 'type', next.type)
      setParam(params, 'category', next.categoryId === null ? null : String(next.categoryId))
      params.delete('page')
      return params
    })
    setDeleteError(null)
  }

  function handlePageChange(nextOffset) {
    const nextPage = nextOffset / PAGE_SIZE + 1
    setSearchParams((prev) => withPage(new URLSearchParams(prev), nextPage))
  }

  async function handleConfirmDelete() {
    const transaction = pendingDelete
    setDeleting(true)
    try {
      await deleteTransaction(transaction.id)
      setDeleteError(null)
    } catch (error) {
      if (!(error instanceof ApiError && error.code === 'not_found')) {
        setDeleteError(error.message)
      }
    } finally {
      setDeleting(false)
      setPendingDelete(null)
      setReloadKey((current) => current + 1)
    }
  }

  return (
    <section className="p-4">
      <h2 className="text-xl font-semibold text-slate-900">Transactions</h2>
      <div className="mt-4">
        <TransactionFilters
          value={{ month, type, categoryId }}
          categories={categories}
          onChange={handleFiltersChange}
        />
      </div>
      {categoriesFailed ? (
        <p className="mt-2 text-sm text-slate-600">Couldn't load categories.</p>
      ) : null}
      {deleteError ? (
        <div role="alert" className="mt-4 text-sm text-rose-700">
          Couldn't delete the transaction: {deleteError}
        </div>
      ) : null}
      {status === 'loading' ? (
        <p role="status" className="mt-4 text-sm text-slate-600">
          Loading…
        </p>
      ) : null}
      {status === 'error' ? (
        <div role="alert" className="mt-4 flex items-center gap-3 text-sm text-rose-700">
          <span>Couldn't load transactions: {result.error.message}</span>
          <button
            type="button"
            onClick={() => setReloadKey((current) => current + 1)}
            className="rounded-md border border-slate-300 px-3 py-1 text-slate-700"
          >
            Try again
          </button>
        </div>
      ) : null}
      {data ? (
        <div className="mt-4 space-y-4">
          <TotalsBar totals={data.totals} />
          {data.total === 0 ? (
            <p className="text-sm text-slate-600">No transactions match these filters.</p>
          ) : (
            <>
              <TransactionTable transactions={data.items} onDelete={setPendingDelete} />
              <Pagination
                total={data.total}
                limit={PAGE_SIZE}
                offset={offset}
                onChange={handlePageChange}
              />
            </>
          )}
        </div>
      ) : null}
      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete transaction?"
        message="Are you sure? This can't be undone."
        confirmLabel="Delete"
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </section>
  )
}
