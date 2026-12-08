import { http, HttpResponse } from 'msw'
import { server } from '../test/server.js'
import { listCategories } from './categories.js'

const response = {
  items: [
    {
      id: 3,
      name: 'Housing',
      kind: 'expense',
      parent_id: null,
      children: [{ id: 14, name: 'Rent', kind: 'expense', parent_id: 3 }],
    },
  ],
  total: 1,
}

describe('listCategories', () => {
  it('sends kind when given', async () => {
    let kind
    server.use(
      http.get('/api/categories', ({ request }) => {
        kind = new URL(request.url).searchParams.get('kind')
        return HttpResponse.json(response)
      }),
    )
    await expect(listCategories({ kind: 'expense' })).resolves.toEqual(response)
    expect(kind).toBe('expense')
  })

  it('omits kind when not given', async () => {
    let search
    server.use(
      http.get('/api/categories', ({ request }) => {
        search = new URL(request.url).search
        return HttpResponse.json(response)
      }),
    )
    await expect(listCategories()).resolves.toEqual(response)
    expect(search).toBe('')
  })
})
