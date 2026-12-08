import { http, HttpResponse } from 'msw'
import { server } from '../test/server.js'
import { ApiError } from './client.js'
import { deleteTransaction, listTransactions } from './transactions.js'

const transaction = {
  id: 42,
  type: 'expense',
  amount: '12.50',
  currency: 'USD',
  date: '2026-12-05',
  category: { id: 14, name: 'Rent', parent: { id: 3, name: 'Housing' } },
  description: 'Netflix',
  notes: null,
  exchange_rate: '0.92310000',
  rate_is_manual: false,
  amount_base: '11.54',
  base_currency: 'EUR',
  created_at: '2026-12-08T15:43:39Z',
  updated_at: '2026-12-08T15:43:39Z',
}

describe('listTransactions', () => {
  it('sends month, type, category_id, limit and offset as query params', async () => {
    let params
    server.use(
      http.get('/api/transactions', ({ request }) => {
        params = new URL(request.url).searchParams
        return HttpResponse.json({ items: [], total: 0, totals: {} })
      }),
    )
    await listTransactions({
      month: '2026-12',
      type: 'expense',
      categoryId: 14,
      limit: 20,
      offset: 40,
    })
    expect(params.get('month')).toBe('2026-12')
    expect(params.get('type')).toBe('expense')
    expect(params.get('category_id')).toBe('14')
    expect(params.get('limit')).toBe('20')
    expect(params.get('offset')).toBe('40')
  })

  it('omits empty, null and undefined filters', async () => {
    let search
    server.use(
      http.get('/api/transactions', ({ request }) => {
        search = new URL(request.url).search
        return HttpResponse.json({ items: [], total: 0, totals: {} })
      }),
    )
    await listTransactions({ month: '', type: null, categoryId: undefined, limit: undefined })
    expect(search).toBe('')
  })

  it('returns the JSON with amounts kept as strings', async () => {
    server.use(
      http.get('/api/transactions', () =>
        HttpResponse.json({
          items: [transaction],
          total: 1,
          totals: { income: '0.00', expense: '11.54', currency: 'EUR' },
        }),
      ),
    )
    const result = await listTransactions()
    expect(result.items[0].amount).toBe('12.50')
    expect(result.items[0].amount_base).toBe('11.54')
    expect(result.totals.expense).toBe('11.54')
    expect(result.total).toBe(1)
  })
})

describe('deleteTransaction', () => {
  it('sends DELETE to /api/transactions/42 and resolves null on 204', async () => {
    let method
    let path
    server.use(
      http.delete('/api/transactions/42', ({ request }) => {
        method = request.method
        path = new URL(request.url).pathname
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await expect(deleteTransaction(42)).resolves.toBeNull()
    expect(method).toBe('DELETE')
    expect(path).toBe('/api/transactions/42')
  })

  it('rejects with ApiError code not_found on a 404 envelope', async () => {
    server.use(
      http.delete('/api/transactions/42', () =>
        HttpResponse.json(
          { error: { code: 'not_found', message: 'Transaction not found' } },
          { status: 404 },
        ),
      ),
    )
    const err = await deleteTransaction(42).catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(404)
    expect(err.code).toBe('not_found')
  })
})
