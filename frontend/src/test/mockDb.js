// In-memory fake backend state for the MSW handlers (docs/api-contract.md).
// Handlers read and write mockDb on every request. resetMockDb() restores the defaults.

const CREATED_AT = '2026-12-08T15:43:39Z'

const defaultCategories = () => [
  {
    id: 2,
    name: 'Groceries',
    kind: 'expense',
    parent_id: null,
    children: [],
  },
  {
    id: 1,
    name: 'Housing',
    kind: 'expense',
    parent_id: null,
    children: [
      { id: 12, name: 'Electricity', kind: 'expense', parent_id: 1 },
      { id: 11, name: 'Rent', kind: 'expense', parent_id: 1 },
    ],
  },
  {
    id: 4,
    name: 'Freelance',
    kind: 'income',
    parent_id: null,
    children: [],
  },
  {
    id: 3,
    name: 'Salary',
    kind: 'income',
    parent_id: null,
    children: [],
  },
]

const defaultTransactions = () => [
  {
    id: 1,
    type: 'expense',
    amount: '1200.00',
    currency: 'EUR',
    date: '2026-12-01',
    category: { id: 11, name: 'Rent', parent: { id: 1, name: 'Housing' } },
    description: 'December rent',
    notes: null,
    exchange_rate: '1.00000000',
    rate_is_manual: false,
    amount_base: '1200.00',
    base_currency: 'EUR',
    created_at: CREATED_AT,
    updated_at: CREATED_AT,
  },
  {
    id: 2,
    type: 'expense',
    amount: '45.30',
    currency: 'USD',
    date: '2026-12-05',
    category: { id: 2, name: 'Groceries', parent: null },
    description: 'Supermarket',
    notes: null,
    exchange_rate: '0.92310000',
    rate_is_manual: false,
    amount_base: '41.82',
    base_currency: 'EUR',
    created_at: CREATED_AT,
    updated_at: CREATED_AT,
  },
  {
    id: 3,
    type: 'income',
    amount: '2500.00',
    currency: 'EUR',
    date: '2026-12-01',
    category: { id: 3, name: 'Salary', parent: null },
    description: 'December salary',
    notes: null,
    exchange_rate: '1.00000000',
    rate_is_manual: false,
    amount_base: '2500.00',
    base_currency: 'EUR',
    created_at: CREATED_AT,
    updated_at: CREATED_AT,
  },
  {
    id: 4,
    type: 'expense',
    amount: '80.00',
    currency: 'EUR',
    date: '2026-12-03',
    category: { id: 12, name: 'Electricity', parent: { id: 1, name: 'Housing' } },
    description: 'Power bill',
    notes: null,
    exchange_rate: '1.00000000',
    rate_is_manual: false,
    amount_base: '80.00',
    base_currency: 'EUR',
    created_at: CREATED_AT,
    updated_at: CREATED_AT,
  },
  {
    id: 5,
    type: 'expense',
    amount: '30.00',
    currency: 'EUR',
    date: '2026-11-20',
    category: { id: 2, name: 'Groceries', parent: null },
    description: 'Market',
    notes: null,
    exchange_rate: '1.00000000',
    rate_is_manual: false,
    amount_base: '30.00',
    base_currency: 'EUR',
    created_at: CREATED_AT,
    updated_at: CREATED_AT,
  },
  {
    id: 6,
    type: 'income',
    amount: '400.00',
    currency: 'GBP',
    date: '2026-11-15',
    category: { id: 4, name: 'Freelance', parent: null },
    description: 'Logo design',
    notes: null,
    exchange_rate: '1.17000000',
    rate_is_manual: false,
    amount_base: '468.00',
    base_currency: 'EUR',
    created_at: CREATED_AT,
    updated_at: CREATED_AT,
  },
]

const FIRST_BUILT_ID = 1000
let nextId = FIRST_BUILT_ID

export const mockDb = {
  categories: defaultCategories(),
  transactions: defaultTransactions(),
  requests: [],
}

export function resetMockDb() {
  mockDb.categories = defaultCategories()
  mockDb.transactions = defaultTransactions()
  mockDb.requests = []
  nextId = FIRST_BUILT_ID
}

// A valid transaction object (contract shape). Not stored in mockDb until setTransactions().
export function buildTransaction(overrides = {}) {
  const id = nextId
  nextId += 1
  return {
    id,
    type: 'expense',
    amount: '10.00',
    currency: 'EUR',
    date: '2026-12-01',
    category: { id: 2, name: 'Groceries', parent: null },
    description: 'Test transaction',
    notes: null,
    exchange_rate: '1.00000000',
    rate_is_manual: false,
    amount_base: '10.00',
    base_currency: 'EUR',
    created_at: CREATED_AT,
    updated_at: CREATED_AT,
    ...overrides,
  }
}

export function setTransactions(list) {
  mockDb.transactions = structuredClone(list)
}

// Logged request URLs for a method and pathname, e.g. requestsTo('GET', '/api/transactions').
export function requestsTo(method, pathname) {
  return mockDb.requests
    .filter((request) => request.method === method.toUpperCase() && request.url.pathname === pathname)
    .map((request) => request.url)
}
