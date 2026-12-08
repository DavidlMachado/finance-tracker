import { api } from './client.js'

// GET /api/categories (docs/api-contract.md: Categories).

/** @param {{kind?: 'expense'|'income'}} [filters] */
export function listCategories({ kind } = {}, { signal } = {}) {
  return api.get('/categories', { query: { kind: kind === '' ? undefined : kind }, signal })
}

// POST, PATCH and DELETE /api/categories (docs/api-contract.md: Categories).

/** @param {{name: string, kind: 'expense'|'income', parentId?: number}} input */
export function createCategory({ name, kind, parentId }, { signal } = {}) {
  const body = { name, kind }
  if (typeof parentId === 'number') body.parent_id = parentId
  return api.post('/categories', body, { signal })
}

export function renameCategory(id, name, { signal } = {}) {
  return api.patch(`/categories/${id}`, { name }, { signal })
}

/** @param {{moveTo?: number}} [options] */
export function deleteCategory(id, { moveTo } = {}, { signal } = {}) {
  const query = typeof moveTo === 'number' ? { move_to: moveTo } : undefined
  return api.delete(`/categories/${id}`, { query, signal })
}
