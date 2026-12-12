import { http, HttpResponse } from 'msw'
import { mockDb } from '../mockDb.js'

// POST, PATCH and DELETE for /api/categories (docs/api-contract.md: Categories).
const NAME_MAX_LENGTH = 50
const INTEGER_PATTERN = /^\d+$/
const POST_FIELDS = ['name', 'kind', 'parent_id']

function errorResponse(status, code, message, details = {}) {
  return HttpResponse.json({ error: { code, message, details } }, { status })
}

function validationError(fields) {
  return errorResponse(400, 'validation_error', 'Invalid request', { fields })
}

function notFound() {
  return errorResponse(404, 'not_found', 'Category not found')
}

function noContent() {
  return new HttpResponse(null, { status: 204 })
}

async function readBody(request) {
  try {
    return await request.json()
  } catch {
    return null
  }
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// Returns the error text for a bad name, or null when the name is valid.
function nameError(name) {
  if (typeof name !== 'string') return 'must be a string'
  const length = name.trim().length
  if (length < 1 || length > NAME_MAX_LENGTH) {
    return `must be 1 to ${NAME_MAX_LENGTH} characters after trimming`
  }
  return null
}

// Finds a category anywhere in the tree: { category, parent } where parent is the top-level
// category for a subcategory, or null for a top-level one.
function locate(id) {
  for (const top of mockDb.categories) {
    if (top.id === id) return { category: top, parent: null }
    const child = top.children.find((c) => c.id === id)
    if (child) return { category: child, parent: top }
  }
  return null
}

// Case-insensitive name clash among siblings: the parent's children, or the top-level
// categories of the same kind when there is no parent.
function isDuplicate(name, kind, parent, excludeId) {
  const key = name.trim().toLowerCase()
  const siblings = parent ? parent.children : mockDb.categories.filter((c) => c.kind === kind)
  return siblings.some((c) => c.id !== excludeId && c.name.trim().toLowerCase() === key)
}

function nextCategoryId() {
  const ids = mockDb.categories.flatMap((c) => [c.id, ...c.children.map((child) => child.id)])
  return Math.max(99, ...ids) + 1
}

// The `category` object a transaction carries for a given category.
function categoryRef({ category, parent }) {
  return {
    id: category.id,
    name: category.name,
    parent: parent ? { id: parent.id, name: parent.name } : null,
  }
}

// POST /api/categories, PATCH /api/categories/:id, DELETE /api/categories/:id
export const categoryMutationHandlers = [
  http.post('/api/categories', async ({ request }) => {
    mockDb.requests.push({ method: request.method, url: new URL(request.url) })
    const body = await readBody(request)
    if (!isObject(body)) {
      return validationError({ body: 'must be a JSON object' })
    }

    const fields = {}
    for (const key of Object.keys(body)) {
      if (!POST_FIELDS.includes(key)) fields[key] = 'unknown field'
    }
    const problem = nameError(body.name)
    if (problem) fields.name = problem
    if (body.kind !== 'expense' && body.kind !== 'income') {
      fields.kind = 'must be expense or income'
    }
    if (Object.keys(fields).length > 0) {
      return validationError(fields)
    }

    const name = body.name.trim()
    const { kind } = body
    let parent = null
    if (body.parent_id !== undefined && body.parent_id !== null) {
      parent = mockDb.categories.find((c) => c.id === body.parent_id && c.kind === kind)
      if (!parent) {
        return errorResponse(400, 'invalid_parent', 'Parent must be a top-level category of the same kind')
      }
    }

    if (isDuplicate(name, kind, parent, null)) {
      return errorResponse(409, 'duplicate_name', 'A category with this name already exists')
    }

    const id = nextCategoryId()
    if (parent) {
      parent.children.push({ id, name, kind, parent_id: parent.id })
    } else {
      mockDb.categories.push({ id, name, kind, parent_id: null, children: [] })
    }
    return HttpResponse.json(
      { id, name, kind, parent_id: parent ? parent.id : null },
      { status: 201 },
    )
  }),

  http.patch('/api/categories/:id', async ({ request, params }) => {
    mockDb.requests.push({ method: request.method, url: new URL(request.url) })
    const found = locate(Number(params.id))
    if (!found) return notFound()

    const body = await readBody(request)
    if (!isObject(body)) {
      return validationError({ body: 'must be a JSON object' })
    }

    const fields = {}
    for (const key of Object.keys(body)) {
      if (key !== 'name') fields[key] = 'unknown field'
    }
    if (!('name' in body)) {
      fields.name = 'is required'
    } else {
      const problem = nameError(body.name)
      if (problem) fields.name = problem
    }
    if (Object.keys(fields).length > 0) {
      return validationError(fields)
    }

    const name = body.name.trim()
    const { category, parent } = found
    if (isDuplicate(name, category.kind, parent, category.id)) {
      return errorResponse(409, 'duplicate_name', 'A category with this name already exists')
    }

    category.name = name
    mockDb.transactions = mockDb.transactions.map((t) => {
      const next = { ...t }
      if (t.category.id === category.id) {
        next.category = { ...t.category, name }
      }
      if (t.category.parent?.id === category.id) {
        next.category = { ...next.category, parent: { ...t.category.parent, name } }
      }
      return next
    })

    return HttpResponse.json({
      id: category.id,
      name,
      kind: category.kind,
      parent_id: parent ? parent.id : null,
    })
  }),

  http.delete('/api/categories/:id', ({ request, params }) => {
    mockDb.requests.push({ method: request.method, url: new URL(request.url) })
    const found = locate(Number(params.id))
    if (!found) return notFound()
    const { category, parent } = found

    if (!parent && category.children.length > 0) {
      return errorResponse(409, 'has_subcategories', 'Delete its subcategories first', {
        subcategory_count: category.children.length,
      })
    }

    const { searchParams } = new URL(request.url)
    const moveParam = searchParams.get('move_to')
    let target = null
    if (moveParam !== null) {
      const targetId = INTEGER_PATTERN.test(moveParam) ? Number(moveParam) : null
      target = targetId !== null && targetId !== category.id ? locate(targetId) : null
      if (!target || target.category.kind !== category.kind) {
        return errorResponse(400, 'invalid_move_target', 'Move target must be another category of the same kind')
      }
    }

    const inUse = mockDb.transactions.filter((t) => t.category.id === category.id)
    if (inUse.length > 0 && !target) {
      return errorResponse(409, 'category_in_use', 'Category has transactions', {
        transaction_count: inUse.length,
      })
    }

    if (target) {
      mockDb.transactions = mockDb.transactions.map((t) =>
        t.category.id === category.id ? { ...t, category: categoryRef(target) } : t,
      )
    }

    if (parent) {
      parent.children = parent.children.filter((c) => c.id !== category.id)
    } else {
      mockDb.categories = mockDb.categories.filter((c) => c.id !== category.id)
    }
    return noContent()
  }),
]
