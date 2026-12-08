// JSDoc types mirroring docs/api-contract.md. Runtime-free: this file only
// declares typedefs so editors can check the shapes of API responses.
//
// ApiError (src/api/client.js) is what every failed request throws:
//   class ApiError extends Error {
//     name: 'ApiError'
//     status: number      // HTTP status, 0 when the network failed
//     code: string        // e.g. 'validation_error', 'not_found', 'network_error', 'http_error'
//     message: string
//     details: object     // e.g. { fields: { name: '...' } }
//   }

/**
 * Money as a string with exactly 2 decimals, e.g. "12.50". Never a number.
 * @typedef {string} Money
 */

/**
 * Exchange rate as a string with exactly 8 decimals, e.g. "0.92310000".
 * 1 unit of the transaction currency = rate units of the base currency.
 * @typedef {string} Rate
 */

/**
 * ISO 4217 currency code, uppercase, e.g. "EUR".
 * @typedef {string} CurrencyCode
 */

/**
 * GET/PATCH /api/settings response.
 * @typedef {Object} Settings
 * @property {CurrencyCode} base_currency
 */

/**
 * GET /api/currencies items.
 * @typedef {Object} Currency
 * @property {CurrencyCode} code
 * @property {string} name
 */

/**
 * @typedef {'expense' | 'income'} CategoryKind
 */

/**
 * @typedef {Object} Category
 * @property {number} id
 * @property {string} name
 * @property {CategoryKind} kind
 * @property {number | null} parent_id
 */

/**
 * Top-level category as returned by GET /api/categories.
 * @typedef {Category & { children: Category[] }} CategoryWithChildren
 */

/**
 * Category as embedded in a transaction. `parent` is null for a top-level category.
 * @typedef {Object} TransactionCategory
 * @property {number} id
 * @property {string} name
 * @property {{ id: number, name: string } | null} parent
 */

/**
 * @typedef {'expense' | 'income'} TransactionType
 */

/**
 * Transaction object (GET/POST/PATCH /api/transactions).
 * @typedef {Object} Transaction
 * @property {number} id
 * @property {TransactionType} type
 * @property {Money} amount
 * @property {CurrencyCode} currency
 * @property {string} date YYYY-MM-DD
 * @property {TransactionCategory} category
 * @property {string} description
 * @property {string | null} notes
 * @property {Rate} exchange_rate
 * @property {boolean} rate_is_manual
 * @property {Money} amount_base
 * @property {CurrencyCode} base_currency
 * @property {string} created_at ISO 8601 UTC timestamp
 * @property {string} updated_at ISO 8601 UTC timestamp
 */

/**
 * Generic list response: `{ items, total }`. Lists with extra fields (e.g. the
 * transactions `totals`) extend this shape.
 * @template T
 * @typedef {Object} ListResponse
 * @property {T[]} items
 * @property {number} total
 */

/**
 * Error body returned by the backend for every error status.
 * @typedef {Object} ApiErrorEnvelope
 * @property {{ code: string, message: string, details: Object<string, any> }} error
 */

export {}
