import { http, HttpResponse } from 'msw'
import { server } from '../test/server.js'
import { ApiError } from './client.js'
import { createCategory, renameCategory, deleteCategory } from './categories.js'

const created = { id: 20, name: 'Rent', kind: 'expense', parent_id: 3 }

describe('createCategory', () => {
  it('posts name and kind with parent_id when given', async () => {
    let method
    let path
    let body
    server.use(
      http.post('/api/categories', async ({ request }) => {
        method = request.method
        path = new URL(request.url).pathname
        body = await request.json()
        return HttpResponse.json(created, { status: 201 })
      }),
    )
    await expect(
      createCategory({ name: 'Rent', kind: 'expense', parentId: 3 }),
    ).resolves.toEqual(created)
    expect(method).toBe('POST')
    expect(path).toBe('/api/categories')
    expect(body).toEqual({ name: 'Rent', kind: 'expense', parent_id: 3 })
  })

  it('omits parent_id from the body when absent', async () => {
    let body
    server.use(
      http.post('/api/categories', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ id: 21, name: 'Food', kind: 'expense', parent_id: null }, { status: 201 })
      }),
    )
    await createCategory({ name: 'Food', kind: 'expense' })
    expect(body).toEqual({ name: 'Food', kind: 'expense' })
    expect(body).not.toHaveProperty('parent_id')
  })

  it('rejects with ApiError on duplicate_name', async () => {
    server.use(
      http.post('/api/categories', () =>
        HttpResponse.json(
          { error: { code: 'duplicate_name', message: 'Duplicate', details: { name: 'Food' } } },
          { status: 409 },
        ),
      ),
    )
    const error = await createCategory({ name: 'Food', kind: 'expense' }).catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(409)
    expect(error.code).toBe('duplicate_name')
  })
})

describe('renameCategory', () => {
  it('patches the category name', async () => {
    let method
    let path
    let body
    server.use(
      http.patch('/api/categories/14', async ({ request }) => {
        method = request.method
        path = new URL(request.url).pathname
        body = await request.json()
        return HttpResponse.json({ id: 14, name: 'Home', kind: 'expense', parent_id: 3 })
      }),
    )
    await expect(renameCategory(14, 'Home')).resolves.toEqual({
      id: 14,
      name: 'Home',
      kind: 'expense',
      parent_id: 3,
    })
    expect(method).toBe('PATCH')
    expect(path).toBe('/api/categories/14')
    expect(body).toEqual({ name: 'Home' })
  })
})

describe('deleteCategory', () => {
  it('sends move_to when given and resolves null on 204', async () => {
    let method
    let path
    let search
    server.use(
      http.delete('/api/categories/14', ({ request }) => {
        method = request.method
        path = new URL(request.url).pathname
        search = new URL(request.url).searchParams.get('move_to')
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await expect(deleteCategory(14, { moveTo: 3 })).resolves.toBeNull()
    expect(method).toBe('DELETE')
    expect(path).toBe('/api/categories/14')
    expect(search).toBe('3')
  })

  it('omits move_to when not given', async () => {
    let search
    server.use(
      http.delete('/api/categories/14', ({ request }) => {
        search = new URL(request.url).search
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await expect(deleteCategory(14)).resolves.toBeNull()
    expect(search).toBe('')
  })

  it('rejects with ApiError code category_in_use and keeps details', async () => {
    server.use(
      http.delete('/api/categories/14', () =>
        HttpResponse.json(
          {
            error: {
              code: 'category_in_use',
              message: 'Category has transactions',
              details: { transaction_count: 12 },
            },
          },
          { status: 409 },
        ),
      ),
    )
    const error = await deleteCategory(14).catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(409)
    expect(error.code).toBe('category_in_use')
    expect(error.details).toEqual({ transaction_count: 12 })
  })
})
