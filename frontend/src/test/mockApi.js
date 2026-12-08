// Fake backend for page tests: an in-memory API that follows docs/api-contract.md.
import { server } from './server.js'
import { resetMockDb } from './mockDb.js'
import { categoryHandlers } from './handlers/categories.js'
import { transactionHandlers } from './handlers/transactions.js'

export const mockApiHandlers = [...categoryHandlers, ...transactionHandlers]

/** Call at the top of a test file: resets the db and registers the handlers before each test. */
export function setupMockApi() {
  beforeEach(() => {
    resetMockDb()
    server.use(...mockApiHandlers)
  })
}
