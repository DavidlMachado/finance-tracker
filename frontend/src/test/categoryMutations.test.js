import { setupCategoriesMockApi } from './mockCategoriesApi.js'

setupCategoriesMockApi()

// Sends a JSON request with plain fetch and returns { status, body }. Empty bodies return null.
const send = async (method, path, body) => {
  const init = { method }
  if (body !== undefined) {
    init.headers = { 'Content-Type': 'application/json' }
    init.body = JSON.stringify(body)
  }
  const res = await fetch(path, init)
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

const expectError = (result, status, code) => {
  expect(result.status).toBe(status)
  expect(result.body.error.code).toBe(code)
}

const expenseNames = async () => {
  const { body } = await send('GET', '/api/categories?kind=expense')
  return body.items.map((c) => c.name)
}

const transactionById = async (id) => {
  const { body } = await send('GET', '/api/transactions')
  return body.items.find((t) => t.id === id)
}

describe('POST /api/categories', () => {
  it('creates a top-level category and it appears sorted in place', async () => {
    const result = await send('POST', '/api/categories', { name: 'Health', kind: 'expense' })

    expect(result.status).toBe(201)
    expect(result.body).toEqual({ id: 100, name: 'Health', kind: 'expense', parent_id: null })
    expect(await expenseNames()).toEqual(['Groceries', 'Health', 'Housing'])
  })

  it('creates a subcategory under a top-level parent, sorted within the parent', async () => {
    const result = await send('POST', '/api/categories', {
      name: 'Internet',
      kind: 'expense',
      parent_id: 1,
    })

    expect(result.status).toBe(201)
    expect(result.body).toEqual({ id: 100, name: 'Internet', kind: 'expense', parent_id: 1 })

    const { body } = await send('GET', '/api/categories?kind=expense')
    const housing = body.items.find((c) => c.name === 'Housing')
    expect(housing.children.map((c) => c.name)).toEqual(['Electricity', 'Internet', 'Rent'])
  })

  it('trims the name before storing it', async () => {
    const result = await send('POST', '/api/categories', { name: '  Pets  ', kind: 'expense' })

    expect(result.status).toBe(201)
    expect(result.body.name).toBe('Pets')
    expect(await expenseNames()).toContain('Pets')
  })

  it('accepts a 50 character name and rejects 51 characters', async () => {
    const fifty = await send('POST', '/api/categories', { name: 'a'.repeat(50), kind: 'expense' })
    expect(fifty.status).toBe(201)

    const fiftyOne = await send('POST', '/api/categories', { name: 'b'.repeat(51), kind: 'expense' })
    expectError(fiftyOne, 400, 'validation_error')
    expect(Object.keys(fiftyOne.body.error.details.fields)).toEqual(['name'])
  })

  it.each([[''], ['   ']])('rejects the blank name %j with validation_error', async (name) => {
    const result = await send('POST', '/api/categories', { name, kind: 'expense' })

    expectError(result, 400, 'validation_error')
    expect(Object.keys(result.body.error.details.fields)).toEqual(['name'])
  })

  it('rejects an unknown kind with validation_error', async () => {
    const result = await send('POST', '/api/categories', { name: 'Savings', kind: 'transfer' })

    expectError(result, 400, 'validation_error')
    expect(Object.keys(result.body.error.details.fields)).toEqual(['kind'])
  })

  it('rejects unknown fields with validation_error', async () => {
    const result = await send('POST', '/api/categories', {
      name: 'Savings',
      kind: 'expense',
      color: 'red',
    })

    expectError(result, 400, 'validation_error')
    expect(Object.keys(result.body.error.details.fields)).toEqual(['color'])
  })

  it('rejects a subcategory as parent with invalid_parent', async () => {
    const result = await send('POST', '/api/categories', { name: 'Gas', kind: 'expense', parent_id: 11 })

    expectError(result, 400, 'invalid_parent')
  })

  it('rejects a parent of a different kind with invalid_parent', async () => {
    const result = await send('POST', '/api/categories', { name: 'Gas', kind: 'expense', parent_id: 3 })

    expectError(result, 400, 'invalid_parent')
  })

  it('rejects a missing parent with invalid_parent', async () => {
    const result = await send('POST', '/api/categories', { name: 'Gas', kind: 'expense', parent_id: 999 })

    expectError(result, 400, 'invalid_parent')
  })

  it('rejects a duplicate top-level name case-insensitively with duplicate_name', async () => {
    const result = await send('POST', '/api/categories', { name: 'groceries', kind: 'expense' })

    expectError(result, 409, 'duplicate_name')
  })

  it('rejects a duplicate subcategory name under the same parent with duplicate_name', async () => {
    const result = await send('POST', '/api/categories', { name: 'rent', kind: 'expense', parent_id: 1 })

    expectError(result, 409, 'duplicate_name')
  })

  it('allows the same subcategory name under a different parent', async () => {
    const result = await send('POST', '/api/categories', { name: 'Rent', kind: 'expense', parent_id: 2 })

    expect(result.status).toBe(201)
    expect(result.body).toEqual({ id: 100, name: 'Rent', kind: 'expense', parent_id: 2 })
  })
})

describe('PATCH /api/categories/:id', () => {
  it('renames a category and the new name shows in categories and transactions', async () => {
    const result = await send('PATCH', '/api/categories/2', { name: 'Food' })

    expect(result.status).toBe(200)
    expect(result.body).toEqual({ id: 2, name: 'Food', kind: 'expense', parent_id: null })
    expect(await expenseNames()).toEqual(['Food', 'Housing'])

    const transaction = await transactionById(2)
    expect(transaction.category).toEqual({ id: 2, name: 'Food', parent: null })
    expect((await transactionById(5)).category.name).toBe('Food')
  })

  it('updates the parent name on transactions when a top-level category is renamed', async () => {
    const result = await send('PATCH', '/api/categories/1', { name: 'Home' })

    expect(result.status).toBe(200)
    expect((await transactionById(1)).category).toEqual({
      id: 11,
      name: 'Rent',
      parent: { id: 1, name: 'Home' },
    })
    expect((await transactionById(4)).category.parent).toEqual({ id: 1, name: 'Home' })
  })

  it('rejects a rename that clashes with a sibling with duplicate_name', async () => {
    const result = await send('PATCH', '/api/categories/2', { name: 'housing' })

    expectError(result, 409, 'duplicate_name')
  })

  it('allows renaming to its own name with different case', async () => {
    const result = await send('PATCH', '/api/categories/2', { name: 'groceries' })

    expect(result.status).toBe(200)
    expect(result.body.name).toBe('groceries')
    expect(await expenseNames()).toEqual(['groceries', 'Housing'])
  })

  it('returns 404 not_found for an unknown id', async () => {
    const result = await send('PATCH', '/api/categories/999', { name: 'Anything' })

    expectError(result, 404, 'not_found')
  })

  it('rejects extra fields with validation_error', async () => {
    const result = await send('PATCH', '/api/categories/2', { name: 'Food', kind: 'income' })

    expectError(result, 400, 'validation_error')
    expect(Object.keys(result.body.error.details.fields)).toEqual(['kind'])
  })

  it('rejects an empty body with validation_error', async () => {
    const result = await send('PATCH', '/api/categories/2')

    expectError(result, 400, 'validation_error')
  })
})

describe('DELETE /api/categories/:id', () => {
  it('returns 404 not_found for an unknown id', async () => {
    const result = await send('DELETE', '/api/categories/999')

    expectError(result, 404, 'not_found')
  })

  it('refuses to delete a top-level category with subcategories', async () => {
    const result = await send('DELETE', '/api/categories/1')

    expectError(result, 409, 'has_subcategories')
    expect(result.body.error.details).toEqual({ subcategory_count: 2 })
  })

  it('refuses to delete a category in use without move_to', async () => {
    const result = await send('DELETE', '/api/categories/2')

    expectError(result, 409, 'category_in_use')
    expect(result.body.error.details).toEqual({ transaction_count: 2 })
  })

  it.each([
    ['self', '2'],
    ['another kind', '3'],
    ['missing', '999'],
    ['non-integer', 'abc'],
  ])('rejects move_to %s with invalid_move_target', async (_label, moveTo) => {
    const result = await send('DELETE', `/api/categories/2?move_to=${moveTo}`)

    expectError(result, 400, 'invalid_move_target')
    expect((await transactionById(2)).category.id).toBe(2)
  })

  it('moves transactions to a subcategory and deletes the category', async () => {
    const result = await send('DELETE', '/api/categories/2?move_to=11')

    expect(result.status).toBe(204)
    expect(result.body).toBeNull()

    expect((await transactionById(2)).category).toEqual({
      id: 11,
      name: 'Rent',
      parent: { id: 1, name: 'Housing' },
    })
    expect((await transactionById(5)).category).toEqual({
      id: 11,
      name: 'Rent',
      parent: { id: 1, name: 'Housing' },
    })
    expect(await expenseNames()).toEqual(['Housing'])
  })

  it('deletes a new unused category with 204', async () => {
    await send('POST', '/api/categories', { name: 'Temp', kind: 'expense' })

    const result = await send('DELETE', '/api/categories/100')

    expect(result.status).toBe(204)
    expect(await expenseNames()).toEqual(['Groceries', 'Housing'])
  })

  it('reports an invalid move_to even when the category is unused', async () => {
    await send('POST', '/api/categories', { name: 'Temp', kind: 'expense' })

    const result = await send('DELETE', '/api/categories/100?move_to=3')

    expectError(result, 400, 'invalid_move_target')
    expect(await expenseNames()).toContain('Temp')
  })
})
