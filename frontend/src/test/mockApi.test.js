import { setupMockApi } from './mockApi.js'
import { buildTransaction, mockDb, requestsTo, resetMockDb, setTransactions } from './mockDb.js'

setupMockApi()

const getJson = async (path) => {
  const res = await fetch(path)
  return { status: res.status, body: await res.json() }
}

const idsOf = (items) => items.map((t) => t.id)

describe('mock API: transactions list', () => {
  it('returns all 6 transactions sorted by date desc then id desc, with totals', async () => {
    const { status, body } = await getJson('/api/transactions')

    expect(status).toBe(200)
    expect(body.total).toBe(6)
    expect(idsOf(body.items)).toEqual([2, 4, 3, 1, 5, 6])
    expect(body.totals).toEqual({ income: '2968.00', expense: '1351.82', currency: 'EUR' })
  })

  it('filters by month', async () => {
    const { body } = await getJson('/api/transactions?month=2026-12')

    expect(body.total).toBe(4)
    expect(idsOf(body.items)).toEqual([2, 4, 3, 1])
    expect(body.totals).toEqual({ income: '2500.00', expense: '1321.82', currency: 'EUR' })
  })

  it('filters by type', async () => {
    const { body } = await getJson('/api/transactions?type=income')

    expect(idsOf(body.items)).toEqual([3, 6])
    expect(body.totals).toEqual({ income: '2968.00', expense: '0.00', currency: 'EUR' })
  })

  it('includes subcategories when filtering by a top-level category', async () => {
    const { body } = await getJson('/api/transactions?category_id=1')

    expect(idsOf(body.items)).toEqual([4, 1])
  })

  it('filters by a subcategory only', async () => {
    const { body } = await getJson('/api/transactions?category_id=11')

    expect(idsOf(body.items)).toEqual([1])
  })

  it('pages with limit and offset while total and totals cover all matches', async () => {
    const first = await getJson('/api/transactions?limit=2')
    expect(idsOf(first.body.items)).toEqual([2, 4])
    expect(first.body.total).toBe(6)
    expect(first.body.totals).toEqual({ income: '2968.00', expense: '1351.82', currency: 'EUR' })

    const second = await getJson('/api/transactions?limit=2&offset=2')
    expect(idsOf(second.body.items)).toEqual([3, 1])
    expect(second.body.total).toBe(6)

    const pastEnd = await getJson('/api/transactions?limit=2&offset=6')
    expect(pastEnd.body.items).toEqual([])
    expect(pastEnd.body.total).toBe(6)
  })

  it.each([
    ['month=2026-13', 'month'],
    ['limit=0', 'limit'],
    ['limit=201', 'limit'],
    ['offset=-1', 'offset'],
    ['category_id=999', 'category_id'],
    ['type=transfer', 'type'],
  ])('rejects %s with 400 validation_error', async (query, field) => {
    const { status, body } = await getJson(`/api/transactions?${query}`)

    expect(status).toBe(400)
    expect(body.error.code).toBe('validation_error')
    expect(body.error.message).toBe('Invalid request')
    expect(Object.keys(body.error.details.fields)).toEqual([field])
  })

  it('returns empty items and 0.00 totals when nothing matches', async () => {
    const { body } = await getJson('/api/transactions?month=2025-01')

    expect(body).toEqual({
      items: [],
      total: 0,
      totals: { income: '0.00', expense: '0.00', currency: 'EUR' },
    })
  })

  it('sums amounts in exact cents', async () => {
    setTransactions([
      buildTransaction({ id: 1, amount_base: '0.10', type: 'expense' }),
      buildTransaction({ id: 2, amount_base: '0.20', type: 'expense' }),
    ])

    const { body } = await getJson('/api/transactions')

    expect(body.totals.expense).toBe('0.30')
  })
})

describe('mock API: DELETE transaction', () => {
  it('removes the transaction so the list no longer contains it', async () => {
    const res = await fetch('/api/transactions/1', { method: 'DELETE' })
    expect(res.status).toBe(204)
    expect(await res.text()).toBe('')

    const { body } = await getJson('/api/transactions')
    expect(body.total).toBe(5)
    expect(idsOf(body.items)).not.toContain(1)
  })

  it('returns 404 not_found for an unknown id', async () => {
    const res = await fetch('/api/transactions/9999', { method: 'DELETE' })
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body).toEqual({
      error: { code: 'not_found', message: 'Transaction not found', details: {} },
    })
  })
})

describe('mock API: categories', () => {
  it('lists both kinds sorted by name when kind is omitted', async () => {
    const { body } = await getJson('/api/categories')

    expect(body.total).toBe(4)
    expect(body.items.map((c) => c.name)).toEqual(['Freelance', 'Groceries', 'Housing', 'Salary'])
  })

  it('filters by kind and sorts subcategories by name', async () => {
    const expense = await getJson('/api/categories?kind=expense')
    expect(expense.body.items.map((c) => c.name)).toEqual(['Groceries', 'Housing'])
    expect(expense.body.total).toBe(2)
    const housing = expense.body.items.find((c) => c.name === 'Housing')
    expect(housing.children.map((c) => c.name)).toEqual(['Electricity', 'Rent'])
    expect(housing.children[1]).toEqual({ id: 11, name: 'Rent', kind: 'expense', parent_id: 1 })

    const income = await getJson('/api/categories?kind=income')
    expect(income.body.items.map((c) => c.name)).toEqual(['Freelance', 'Salary'])
  })

  it('rejects an unknown kind with 400 validation_error', async () => {
    const { status, body } = await getJson('/api/categories?kind=transfer')

    expect(status).toBe(400)
    expect(body.error.code).toBe('validation_error')
    expect(Object.keys(body.error.details.fields)).toEqual(['kind'])
  })
})

describe('mock API: request log and reset', () => {
  it('records the query of each GET /api/transactions', async () => {
    await fetch('/api/transactions?month=2026-12&limit=5')

    const logged = requestsTo('GET', '/api/transactions')
    expect(logged).toHaveLength(1)
    expect(logged[0].searchParams.get('month')).toBe('2026-12')
    expect(logged[0].searchParams.get('limit')).toBe('5')
  })

  it('resetMockDb restores deleted rows and clears the request log', async () => {
    await fetch('/api/transactions/1', { method: 'DELETE' })
    expect(requestsTo('DELETE', '/api/transactions/1')).toHaveLength(1)

    resetMockDb()
    expect(mockDb.requests).toEqual([])

    const { body } = await getJson('/api/transactions')
    expect(body.total).toBe(6)
    expect(idsOf(body.items)).toContain(1)
  })
})

describe('mock API: buildTransaction and setTransactions', () => {
  it('builds valid transactions with ids from 1000 and merges overrides', () => {
    const first = buildTransaction()
    const second = buildTransaction({ description: 'Override', type: 'income' })

    expect(first.id).toBe(1000)
    expect(second.id).toBe(1001)
    expect(second.description).toBe('Override')
    expect(second.type).toBe('income')
    expect(second.base_currency).toBe('EUR')
  })

  it('setTransactions replaces the stored list', async () => {
    setTransactions([buildTransaction({ id: 42, date: '2026-01-05' })])

    const { body } = await getJson('/api/transactions')
    expect(idsOf(body.items)).toEqual([42])
    expect(body.total).toBe(1)
  })
})
