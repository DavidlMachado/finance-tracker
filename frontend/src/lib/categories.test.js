import { categoryLabel, flattenCategories, findCategory } from './categories.js'

const tree = [
  {
    id: 3,
    name: 'Housing',
    kind: 'expense',
    parent_id: null,
    children: [
      { id: 14, name: 'Rent', kind: 'expense', parent_id: 3 },
      { id: 15, name: 'Utilities bill', kind: 'expense', parent_id: 3 },
    ],
  },
  { id: 4, name: 'Groceries', kind: 'expense', parent_id: null, children: [] },
  { id: 5, name: 'Salary', kind: 'income', parent_id: null },
]

describe('categoryLabel', () => {
  it('returns the name for a top-level category', () => {
    expect(categoryLabel({ id: 4, name: 'Groceries', parent: null })).toBe('Groceries')
  })

  it('joins parent and child with the separator for a subcategory', () => {
    expect(categoryLabel({ id: 14, name: 'Rent', parent: { id: 3, name: 'Housing' } })).toBe(
      'Housing › Rent',
    )
  })

  it('returns an empty string for null', () => {
    expect(categoryLabel(null)).toBe('')
  })
})

describe('flattenCategories', () => {
  it('keeps API order with children after their parent', () => {
    expect(flattenCategories(tree)).toEqual([
      { id: 3, name: 'Housing', kind: 'expense', parentId: null, depth: 0 },
      { id: 14, name: 'Rent', kind: 'expense', parentId: 3, depth: 1 },
      { id: 15, name: 'Utilities bill', kind: 'expense', parentId: 3, depth: 1 },
      { id: 4, name: 'Groceries', kind: 'expense', parentId: null, depth: 0 },
      { id: 5, name: 'Salary', kind: 'income', parentId: null, depth: 0 },
    ])
  })

  it('treats missing children as empty', () => {
    expect(flattenCategories([{ id: 5, name: 'Salary', kind: 'income', parent_id: null }])).toEqual([
      { id: 5, name: 'Salary', kind: 'income', parentId: null, depth: 0 },
    ])
  })

  it('returns an empty array for an empty tree', () => {
    expect(flattenCategories([])).toEqual([])
  })
})

describe('findCategory', () => {
  it('finds a top-level category', () => {
    expect(findCategory(tree, 4)).toEqual({
      id: 4,
      name: 'Groceries',
      kind: 'expense',
      parentId: null,
      depth: 0,
    })
  })

  it('finds a subcategory', () => {
    expect(findCategory(tree, 14)).toEqual({
      id: 14,
      name: 'Rent',
      kind: 'expense',
      parentId: 3,
      depth: 1,
    })
  })

  it('returns null when the id is missing', () => {
    expect(findCategory(tree, 999)).toBeNull()
  })
})
