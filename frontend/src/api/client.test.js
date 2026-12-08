import { http, HttpResponse } from 'msw'
import { server } from '../test/server.js'
import { ApiError, api, apiRequest } from './client.js'
import { getHealth } from './health.js'

describe('apiRequest', () => {
  it('returns parsed JSON on success', async () => {
    await expect(apiRequest('/health')).resolves.toEqual({ status: 'ok' })
  })

  it('getHealth returns the health payload', async () => {
    await expect(getHealth()).resolves.toEqual({ status: 'ok' })
  })

  it('skips undefined and null query values and encodes the rest', async () => {
    let search
    server.use(
      http.get('/api/items', ({ request }) => {
        search = new URL(request.url).search
        return HttpResponse.json({ items: [], total: 0 })
      }),
    )
    await apiRequest('/items', {
      query: { a: 1, b: undefined, c: null, q: 'a&b', d: 'x y' },
    })
    expect(search).toBe('?a=1&q=a%26b&d=x+y')
  })

  it('adds no "?" when every query value is skipped', async () => {
    let search
    server.use(
      http.get('/api/items', ({ request }) => {
        search = new URL(request.url).search
        return HttpResponse.json({ items: [], total: 0 })
      }),
    )
    await apiRequest('/items', { query: { b: undefined, c: null } })
    expect(search).toBe('')
  })

  it('sends a JSON body with Content-Type on POST', async () => {
    let body
    let contentType
    server.use(
      http.post('/api/items', async ({ request }) => {
        body = await request.json()
        contentType = request.headers.get('Content-Type')
        return HttpResponse.json({ id: 1 }, { status: 201 })
      }),
    )
    await expect(api.post('/items', { amount: '12.50' })).resolves.toEqual({ id: 1 })
    expect(body).toEqual({ amount: '12.50' })
    expect(contentType).toBe('application/json')
  })

  it('sends no body or Content-Type when body is undefined', async () => {
    let contentType
    let hasBody
    server.use(
      http.get('/api/items', ({ request }) => {
        contentType = request.headers.get('Content-Type')
        hasBody = request.body !== null
        return HttpResponse.json({ items: [], total: 0 })
      }),
    )
    await apiRequest('/items')
    expect(contentType).toBeNull()
    expect(hasBody).toBe(false)
  })

  it('uses PATCH for api.patch', async () => {
    let method
    let body
    server.use(
      http.patch('/api/categories/3', async ({ request }) => {
        method = request.method
        body = await request.json()
        return HttpResponse.json({ id: 3, name: 'Home' })
      }),
    )
    await expect(api.patch('/categories/3', { name: 'Home' })).resolves.toEqual({
      id: 3,
      name: 'Home',
    })
    expect(method).toBe('PATCH')
    expect(body).toEqual({ name: 'Home' })
  })

  it('uses DELETE for api.delete and returns null on 204', async () => {
    let method
    server.use(
      http.delete('/api/categories/3', ({ request }) => {
        method = request.method
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await expect(api.delete('/categories/3')).resolves.toBeNull()
    expect(method).toBe('DELETE')
  })

  it('returns null for a 204 response', async () => {
    server.use(http.get('/api/items', () => new HttpResponse(null, { status: 204 })))
    await expect(apiRequest('/items')).resolves.toBeNull()
  })

  it('throws ApiError with status, code, message and details from the envelope', async () => {
    server.use(
      http.post('/api/items', () =>
        HttpResponse.json(
          {
            error: {
              code: 'validation_error',
              message: 'Invalid input',
              details: { fields: { name: 'must not be empty' } },
            },
          },
          { status: 400 },
        ),
      ),
    )
    const err = await api.post('/items', { name: '' }).catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toBeInstanceOf(Error)
    expect(err.name).toBe('ApiError')
    expect(err.status).toBe(400)
    expect(err.code).toBe('validation_error')
    expect(err.message).toBe('Invalid input')
    expect(err.details).toEqual({ fields: { name: 'must not be empty' } })
  })

  it('defaults details to {} when the envelope has none', async () => {
    server.use(
      http.get('/api/items', () =>
        HttpResponse.json(
          { error: { code: 'not_found', message: 'Missing' } },
          { status: 404 },
        ),
      ),
    )
    const err = await apiRequest('/items').catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(404)
    expect(err.code).toBe('not_found')
    expect(err.details).toEqual({})
  })

  it('maps a non-JSON error body to http_error', async () => {
    server.use(
      http.get(
        '/api/items',
        () =>
          new HttpResponse('<h1>oops</h1>', {
            status: 500,
            headers: { 'Content-Type': 'text/html' },
          }),
      ),
    )
    const err = await apiRequest('/items').catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.code).toBe('http_error')
    expect(err.status).toBe(500)
    expect(err.message).toBe('Request failed with status 500')
    expect(err.details).toEqual({})
  })

  it('maps a JSON error without the envelope to http_error', async () => {
    server.use(
      http.get('/api/items', () => HttpResponse.json({ detail: 'x' }, { status: 422 })),
    )
    const err = await apiRequest('/items').catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.code).toBe('http_error')
    expect(err.status).toBe(422)
  })

  it('maps a network failure to status 0 network_error', async () => {
    server.use(http.get('/api/health', () => HttpResponse.error()))
    const err = await apiRequest('/health').catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(0)
    expect(err.code).toBe('network_error')
    expect(err.message).toBe('Could not reach the server.')
    expect(err.details).toEqual({})
  })

  it('rethrows AbortError unchanged', async () => {
    const controller = new AbortController()
    controller.abort()
    const err = await apiRequest('/health', { signal: controller.signal }).catch((e) => e)
    expect(err).not.toBeInstanceOf(ApiError)
    expect(err.name).toBe('AbortError')
  })
})
