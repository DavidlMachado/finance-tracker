const LABEL_SEPARATOR = ' › '

/** 'Housing › Rent' for a subcategory, 'Groceries' for a top-level one. */
export function categoryLabel(category) {
  if (!category) return ''
  if (category.parent) return `${category.parent.name}${LABEL_SEPARATOR}${category.name}`
  return category.name
}

/** Flatten the tree for a select, keeping API order: parent, then its children. */
export function flattenCategories(items) {
  const flattened = []
  for (const parent of items) {
    flattened.push({ id: parent.id, name: parent.name, kind: parent.kind, parentId: null, depth: 0 })
    for (const child of parent.children ?? []) {
      flattened.push({
        id: child.id,
        name: child.name,
        kind: child.kind,
        parentId: child.parent_id,
        depth: 1,
      })
    }
  }
  return flattened
}

/** Find a category (top-level or child) by id in the tree; null if missing. */
export function findCategory(items, id) {
  return flattenCategories(items).find((category) => category.id === id) ?? null
}
