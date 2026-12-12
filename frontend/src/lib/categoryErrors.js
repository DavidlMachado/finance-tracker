import { ApiError } from '../api/client.js'

/** User-facing message for an error from a categories call. */
export function categoryErrorMessage(error) {
  if (error instanceof ApiError) {
    const details = error.details ?? {}
    switch (error.code) {
      case 'duplicate_name':
        return 'A category with this name already exists here.'
      case 'invalid_parent':
        return 'Subcategories can only be added under a top-level category of the same kind.'
      case 'validation_error': {
        const fields = details.fields
        if (fields && typeof fields === 'object') {
          const first = Object.values(fields)[0]
          if (first !== undefined) return `Invalid name: ${first}`
        }
        return 'Invalid name.'
      }
      case 'has_subcategories': {
        const n = details.subcategory_count
        if (n === undefined || n === null) return 'Delete its subcategories first.'
        if (n === 1) return 'Delete its subcategory first.'
        return `Delete its ${n} subcategories first.`
      }
      case 'category_in_use': {
        const n = details.transaction_count
        if (typeof n !== 'number') return 'It still has transactions.'
        if (n === 1) return 'It still has 1 transaction.'
        return `It still has ${n} transactions.`
      }
      case 'invalid_move_target':
        return 'Choose a different category of the same kind.'
      case 'not_found':
        return 'This category no longer exists.'
      case 'network_error':
        return error.message
      default:
        break
    }
  }
  return `Something went wrong: ${error?.message ?? 'unknown error'}`
}
