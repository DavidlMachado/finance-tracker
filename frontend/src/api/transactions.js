import { api } from './client.js'

// GET /api/transactions and DELETE /api/transactions/{id} (docs/api-contract.md: Transactions).

/**
 * @param {{month?: string, type?: 'expense'|'income', categoryId?: number, limit?: number, offset?: number}} filters
 */
export function listTransactions(filters = {}, { signal } = {}) {
  const { month, type, categoryId, limit, offset } = filters
  return api.get('/transactions', {
    query: {
      month: emptyToUndefined(month),
      type: emptyToUndefined(type),
      category_id: categoryId,
      limit,
      offset,
    },
    signal,
  })
}

export function deleteTransaction(id, { signal } = {}) {
  return api.delete(`/transactions/${id}`, { signal })
}

function emptyToUndefined(value) {
  return value === '' ? undefined : value
}
