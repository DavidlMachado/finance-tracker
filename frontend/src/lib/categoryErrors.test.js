import { ApiError } from '../api/client.js'
import { categoryErrorMessage } from './categoryErrors.js'

function apiError(code, details = {}) {
  return new ApiError({ status: 400, code, message: 'server message', details })
}

describe('categoryErrorMessage', () => {
  it('maps duplicate_name', () => {
    expect(categoryErrorMessage(apiError('duplicate_name'))).toBe(
      'A category with this name already exists here.',
    )
  })

  it('maps invalid_parent', () => {
    expect(categoryErrorMessage(apiError('invalid_parent'))).toBe(
      'Subcategories can only be added under a top-level category of the same kind.',
    )
  })

  it('maps validation_error with the first field message', () => {
    expect(
      categoryErrorMessage(apiError('validation_error', { fields: { name: 'Too long' } })),
    ).toBe('Invalid name: Too long')
  })

  it('maps validation_error without usable fields to a generic message', () => {
    expect(categoryErrorMessage(apiError('validation_error'))).toBe('Invalid name.')
    expect(categoryErrorMessage(apiError('validation_error', { fields: {} }))).toBe('Invalid name.')
    expect(categoryErrorMessage(apiError('validation_error', { fields: 'bad' }))).toBe(
      'Invalid name.',
    )
  })

  it('maps has_subcategories with a plural count', () => {
    expect(categoryErrorMessage(apiError('has_subcategories', { subcategory_count: 2 }))).toBe(
      'Delete its 2 subcategories first.',
    )
  })

  it('maps has_subcategories with a singular count', () => {
    expect(categoryErrorMessage(apiError('has_subcategories', { subcategory_count: 1 }))).toBe(
      'Delete its subcategory first.',
    )
  })

  it('maps has_subcategories without a count', () => {
    expect(categoryErrorMessage(apiError('has_subcategories'))).toBe(
      'Delete its subcategories first.',
    )
  })

  it('maps category_in_use with a plural count', () => {
    expect(categoryErrorMessage(apiError('category_in_use', { transaction_count: 12 }))).toBe(
      'It still has 12 transactions.',
    )
  })

  it('maps category_in_use with a singular count', () => {
    expect(categoryErrorMessage(apiError('category_in_use', { transaction_count: 1 }))).toBe(
      'It still has 1 transaction.',
    )
  })

  it('maps category_in_use without a usable count', () => {
    expect(categoryErrorMessage(apiError('category_in_use'))).toBe('It still has transactions.')
    expect(categoryErrorMessage(apiError('category_in_use', { transaction_count: '3' }))).toBe(
      'It still has transactions.',
    )
  })

  it('maps invalid_move_target', () => {
    expect(categoryErrorMessage(apiError('invalid_move_target'))).toBe(
      'Choose a different category of the same kind.',
    )
  })

  it('maps not_found', () => {
    expect(categoryErrorMessage(apiError('not_found'))).toBe('This category no longer exists.')
  })

  it('returns the message for network_error', () => {
    const error = new ApiError({
      status: 0,
      code: 'network_error',
      message: 'Could not reach the server.',
    })
    expect(categoryErrorMessage(error)).toBe('Could not reach the server.')
  })

  it('falls back to a generic message for unknown codes', () => {
    expect(categoryErrorMessage(apiError('something_else'))).toBe(
      'Something went wrong: server message',
    )
  })

  it('falls back to a generic message for non-ApiError values', () => {
    expect(categoryErrorMessage(new Error('boom'))).toBe('Something went wrong: boom')
    expect(categoryErrorMessage(new Error())).toBe('Something went wrong: ')
    expect(categoryErrorMessage(null)).toBe('Something went wrong: unknown error')
    expect(categoryErrorMessage(undefined)).toBe('Something went wrong: unknown error')
  })
})
