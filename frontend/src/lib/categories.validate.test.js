import { CATEGORY_NAME_MAX, validateCategoryName } from './categories.js'

describe('validateCategoryName', () => {
  it('exposes the 50 character maximum', () => {
    expect(CATEGORY_NAME_MAX).toBe(50)
  })

  it('rejects a non-string', () => {
    expect(validateCategoryName(undefined)).toBe('Enter a name.')
    expect(validateCategoryName(null)).toBe('Enter a name.')
    expect(validateCategoryName(42)).toBe('Enter a name.')
  })

  it('rejects an empty or whitespace-only name', () => {
    expect(validateCategoryName('')).toBe('Enter a name.')
    expect(validateCategoryName('   ')).toBe('Enter a name.')
  })

  it('accepts exactly 50 characters', () => {
    expect(validateCategoryName('a'.repeat(50))).toBeNull()
  })

  it('rejects 51 characters', () => {
    expect(validateCategoryName('a'.repeat(51))).toBe('Use at most 50 characters.')
  })

  it('measures length after trimming', () => {
    expect(validateCategoryName('  Food  ')).toBeNull()
    expect(validateCategoryName(`  ${'a'.repeat(50)}  `)).toBeNull()
    expect(validateCategoryName(`  ${'a'.repeat(51)}  `)).toBe('Use at most 50 characters.')
  })
})
