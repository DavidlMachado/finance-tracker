import { http, HttpResponse } from 'msw'
import { server } from './server.js'

describe('MSW', () => {
  it('intercepts fetch(\'/api/health\') with the contract response', async () => {
    const res = await fetch('/api/health')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'ok' })
  })

  it('fails a request that has no handler', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      await expect(fetch('/api/not-a-real-endpoint')).rejects.toThrow()
      const logged = [...errorSpy.mock.calls, ...warnSpy.mock.calls]
        .map((args) => args.join(' '))
        .join('\n')
      expect(logged).toContain('/api/not-a-real-endpoint')
    } finally {
      errorSpy.mockRestore()
      warnSpy.mockRestore()
    }
  })

  it('lets a test override a handler per test', async () => {
    server.use(
      http.get('/api/health', () => HttpResponse.json({ status: 'down' }, { status: 503 })),
    )
    const res = await fetch('/api/health')
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ status: 'down' })
  })

  it('restores the default handler after resetHandlers', async () => {
    const res = await fetch('/api/health')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'ok' })
  })
})
