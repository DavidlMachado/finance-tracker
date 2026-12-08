import { http, HttpResponse } from 'msw'

// GET /api/health (docs/api-contract.md: Health) -> 200 { "status": "ok" }
export const healthHandlers = [
  http.get('/api/health', () => HttpResponse.json({ status: 'ok' })),
]
