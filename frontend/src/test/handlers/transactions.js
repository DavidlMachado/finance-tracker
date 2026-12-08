import { http, HttpResponse } from 'msw'
import { mockDb } from '../mockDb.js'

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/
const INTEGER_PATTERN = /^\d+$/

function validationError(fields) {
  return HttpResponse.json(
    { error: { code: 'validation_error', message: 'Invalid request', details: { fields } } },
    { status: 400 },
  )
}

function notFound() {
  return HttpResponse.json(
    { error: { code: 'not_found', message: 'Transaction not found', details: {} } },
    { status: 404 },
  )
}

// Money is summed as BigInt cents, never as floats.
function toCents(amount) {
  const [whole, fraction = ''] = amount.split('.')
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))
}

function formatCents(cents) {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`
}

function sumBase(transactions) {
  return formatCents(transactions.reduce((sum, t) => sum + toCents(t.amount_base), 0n))
}

// Date descending, then id descending (docs/api-contract.md: Transactions).
function newestFirst(a, b) {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1
  return b.id - a.id
}

// A top-level category filter also includes its subcategories.
function matchesCategory(transaction, categoryId) {
  const isTopLevel = mockDb.categories.some((category) => category.id === categoryId)
  return (
    transaction.category.id === categoryId ||
    (isTopLevel && transaction.category.parent?.id === categoryId)
  )
}

function allCategoryIds() {
  return mockDb.categories.flatMap((category) => [category.id, ...category.children.map((c) => c.id)])
}

// GET /api/transactions, DELETE /api/transactions/:id (docs/api-contract.md: Transactions)
export const transactionHandlers = [
  http.get('/api/transactions', ({ request }) => {
    mockDb.requests.push({ method: request.method, url: new URL(request.url) })
    const { searchParams } = new URL(request.url)
    const month = searchParams.get('month')
    const type = searchParams.get('type')
    const categoryParam = searchParams.get('category_id')
    const limitParam = searchParams.get('limit')
    const offsetParam = searchParams.get('offset')

    const fields = {}
    if (month !== null && !MONTH_PATTERN.test(month)) {
      fields.month = 'must be in YYYY-MM format'
    }
    if (type !== null && type !== 'expense' && type !== 'income') {
      fields.type = 'must be expense or income'
    }
    let categoryId = null
    if (categoryParam !== null) {
      if (!INTEGER_PATTERN.test(categoryParam) || Number(categoryParam) < 1) {
        fields.category_id = 'must be a positive integer'
      } else if (!allCategoryIds().includes(Number(categoryParam))) {
        fields.category_id = 'unknown category'
      } else {
        categoryId = Number(categoryParam)
      }
    }
    let limit = 50
    if (limitParam !== null) {
      if (!INTEGER_PATTERN.test(limitParam) || Number(limitParam) < 1 || Number(limitParam) > 200) {
        fields.limit = 'must be an integer from 1 to 200'
      } else {
        limit = Number(limitParam)
      }
    }
    let offset = 0
    if (offsetParam !== null) {
      if (!INTEGER_PATTERN.test(offsetParam)) {
        fields.offset = 'must be an integer of 0 or more'
      } else {
        offset = Number(offsetParam)
      }
    }
    if (Object.keys(fields).length > 0) {
      return validationError(fields)
    }

    const matches = mockDb.transactions
      .filter((t) => month === null || t.date.startsWith(month))
      .filter((t) => type === null || t.type === type)
      .filter((t) => categoryId === null || matchesCategory(t, categoryId))
      .sort(newestFirst)

    return HttpResponse.json({
      items: matches.slice(offset, offset + limit),
      total: matches.length,
      totals: {
        income: sumBase(matches.filter((t) => t.type === 'income')),
        expense: sumBase(matches.filter((t) => t.type === 'expense')),
        currency: 'EUR',
      },
    })
  }),

  http.delete('/api/transactions/:id', ({ request, params }) => {
    mockDb.requests.push({ method: request.method, url: new URL(request.url) })
    const exists = mockDb.transactions.some((t) => String(t.id) === params.id)
    if (!exists) {
      return notFound()
    }
    mockDb.transactions = mockDb.transactions.filter((t) => String(t.id) !== params.id)
    return new HttpResponse(null, { status: 204 })
  }),
]
