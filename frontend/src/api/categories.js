import { api } from './client.js'

// GET /api/categories (docs/api-contract.md: Categories).

/** @param {{kind?: 'expense'|'income'}} [filters] */
export function listCategories({ kind } = {}, { signal } = {}) {
  return api.get('/categories', { query: { kind: kind === '' ? undefined : kind }, signal })
}
