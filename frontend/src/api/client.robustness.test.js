import { http, HttpResponse, delay } from 'msw'
import { server } from '../test/server.js'
import { ApiError, api, apiRequest } from './client.js'

describe('apiRequest robustness', () => {
  it('rethrows a custom abort reason unchanged', async () => {
    const reason = new Error('stop')
    const controller = new AbortController()
    controller.abort(reason)
    const err = await apiRequest('/health', { signal: controller.signal }).catch((e) => e)
    expect(err).toBe(reason)
    expect(err).not.toBeInstanceOf(ApiError)
  })

  it('rethrows a request aborted while in flight unchanged', async () => {
    server.use(
      http.get('/api/items', async () => {
        await delay('infinite')
        return HttpResponse.json({ items: [] })
      }),
    )
    const controller = new AbortController()
    const promise = apiRequest('/items', { signal: controller.signal }).catch((e) => e)
    controller.abort()
    const err = await promise
    expect(err).not.toBeInstanceOf(ApiError)
    expect(err.name).toBe('AbortError')
  })

  it('maps a 200 with an empty body to invalid_response', async () => {
    server.use(http.get('/api/items', () => new HttpResponse('', { status: 200 })))
    const err = await apiRequest('/items').catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.code).toBe('invalid_response')
    expect(err.status).toBe(200)
    expect(err.message).toBe('The server sent an invalid response.')
    expect(err.details).toEqual({})
  })

  it('maps a 200 with an HTML body to invalid_response', async () => {
    server.use(
      http.get(
        '/api/items',
        () =>
          new HttpResponse('<html>hi</html>', {
            status: 200,
            headers: { 'Content-Type': 'text/html' },
          }),
      ),
    )
    const err = await apiRequest('/items').catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.code).toBe('invalid_response')
    expect(err.status).toBe(200)
  })

  it('still returns null for a 204 response', async () => {
    server.use(http.delete('/api/items/1', () => new HttpResponse(null, { status: 204 })))
    await expect(api.delete('/items/1')).resolves.toBeNull()
  })
})
