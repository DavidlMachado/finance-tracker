// Starts the MSW fake backend (src/test/server.js) for every test file.
// Unhandled requests fail the test.
import { server } from './server.js'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
