import { api } from './client.js'

// GET /api/health -> { "status": "ok" }
export function getHealth() {
  return api.get('/health')
}
