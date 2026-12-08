// Thin fetch wrapper for the backend API (docs/api-contract.md: Conventions, Errors).
// Amounts stay strings: JSON is returned as-is, never parsed into numbers.

export class ApiError extends Error {
  constructor({ status, code, message, details = {} }) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.message = message
    this.details = details
  }
}

export async function apiRequest(path, { method = 'GET', query, body, signal } = {}) {
  const params = new URLSearchParams()
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue
      params.append(key, String(value))
    }
  }
  const search = params.toString()
  const url = `/api${path}${search ? `?${search}` : ''}`

  const headers = { Accept: 'application/json' }
  const init = { method, headers, signal }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body)
  }

  let res
  try {
    res = await fetch(url, init)
  } catch (err) {
    if (signal?.aborted || err?.name === 'AbortError') throw err
    throw new ApiError({
      status: 0,
      code: 'network_error',
      message: 'Could not reach the server.',
      details: {},
    })
  }

  if (res.status === 204) return null
  if (res.ok) {
    const text = await res.text()
    let data
    try {
      data = JSON.parse(text)
    } catch {
      data = undefined
    }
    if (data === undefined) {
      throw new ApiError({
        status: res.status,
        code: 'invalid_response',
        message: 'The server sent an invalid response.',
        details: {},
      })
    }
    return data
  }

  const text = await res.text()
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    parsed = undefined
  }
  const envelope = parsed?.error
  if (envelope && typeof envelope === 'object' && typeof envelope.code === 'string') {
    throw new ApiError({
      status: res.status,
      code: envelope.code,
      message: envelope.message ?? res.statusText,
      details: envelope.details ?? {},
    })
  }
  throw new ApiError({
    status: res.status,
    code: 'http_error',
    message: `Request failed with status ${res.status}`,
    details: {},
  })
}

export const api = {
  get: (path, opts) => apiRequest(path, { ...opts, method: 'GET' }),
  post: (path, body, opts) => apiRequest(path, { ...opts, method: 'POST', body }),
  patch: (path, body, opts) => apiRequest(path, { ...opts, method: 'PATCH', body }),
  delete: (path, opts) => apiRequest(path, { ...opts, method: 'DELETE' }),
}
