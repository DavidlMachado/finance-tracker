import { currentMonth, isValidMonth, formatDate } from './dates.js'

describe('currentMonth', () => {
  it('returns the zero-padded local year and month', () => {
    expect(currentMonth(new Date(2026, 0, 3))).toBe('2026-01')
  })

  it('uses the local date at the end of the year', () => {
    expect(currentMonth(new Date(2026, 11, 31, 23, 59))).toBe('2026-12')
  })
})

describe('isValidMonth', () => {
  it.each(['2026-12', '2026-01'])('accepts %s', (value) => {
    expect(isValidMonth(value)).toBe(true)
  })

  it.each(['2026-13', '2026-00', '2026-1', '', null, 202612, undefined])('rejects %p', (value) => {
    expect(isValidMonth(value)).toBe(false)
  })
})

describe('formatDate', () => {
  it.each([
    ['2026-12-05', 'en-US', 'Dec 5, 2026'],
    ['2026-01-01', 'en-US', 'Jan 1, 2026'],
    ['2026-02-28', 'en-US', 'Feb 28, 2026'],
  ])('formats %s (%s) as %s', (isoDate, locale, expected) => {
    expect(formatDate(isoDate, locale)).toBe(expected)
  })

  it('returns invalid input unchanged', () => {
    expect(formatDate('2026-1-05')).toBe('2026-1-05')
    expect(formatDate('05/12/2026')).toBe('05/12/2026')
    expect(formatDate('')).toBe('')
    expect(formatDate(null)).toBe(null)
  })
})
