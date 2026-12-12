// Fake backend for the categories page tests: the read and transaction handlers plus category mutations.
import { server } from './server.js'
import { resetMockDb } from './mockDb.js'
import { mockApiHandlers } from './mockApi.js'
import { categoryMutationHandlers } from './handlers/categoryMutations.js'

export const categoriesPageHandlers = [...mockApiHandlers, ...categoryMutationHandlers]

/** Call at the top level of a test file: resets the db and registers all handlers incl. category mutations before each test. */
export function setupCategoriesMockApi() {
  beforeEach(() => {
    resetMockDb()
    server.use(...categoriesPageHandlers)
  })
}
