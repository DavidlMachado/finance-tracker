import { http, HttpResponse } from 'msw'
import { mockDb } from '../mockDb.js'

// Case-insensitive name order, ties by id (docs/api-contract.md: Categories).
const byName = (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || a.id - b.id

// GET /api/categories[?kind=expense|income] (docs/api-contract.md: Categories)
export const categoryHandlers = [
  http.get('/api/categories', ({ request }) => {
    mockDb.requests.push({ method: request.method, url: new URL(request.url) })
    const kind = new URL(request.url).searchParams.get('kind')

    if (kind !== null && kind !== 'expense' && kind !== 'income') {
      return HttpResponse.json(
        {
          error: {
            code: 'validation_error',
            message: 'Invalid request',
            details: { fields: { kind: 'must be expense or income' } },
          },
        },
        { status: 400 },
      )
    }

    const items = mockDb.categories
      .filter((category) => kind === null || category.kind === kind)
      .sort(byName)
      .map((category) => ({ ...category, children: [...category.children].sort(byName) }))

    return HttpResponse.json({ items, total: items.length })
  }),
]
