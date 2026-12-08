import {
  formatMoney,
  isValidAmount,
  toApiAmount,
  isValidRate,
  toApiRate,
} from './money.js'

describe('formatMoney', () => {
  it.each([
    ['1234.50', 'EUR', '€1,234.50'],
    ['0.00', 'USD', '$0.00'],
    ['1000000.00', 'JPY', '¥1,000,000.00'],
    ['12.5', 'GBP', '£12.50'],
    ['-5.00', 'EUR', '-€5.00'],
    ['9999999999.99', 'EUR', '€9,999,999,999.99'],
    ['12345678901234567.89', 'EUR', '€12,345,678,901,234,567.89'],
  ])('formats %s %s as %s', (amount, currency, expected) => {
    expect(formatMoney(amount, currency)).toBe(expected)
  })

  it('formats with a non-default locale', () => {
    const result = formatMoney('1234.50', 'EUR', 'pt-PT')
    expect(result).toContain(',50')
    expect(result).toContain('€')
  })

  it('throws TypeError for a number amount', () => {
    expect(() => formatMoney(12.5, 'EUR')).toThrow(TypeError)
  })

  it.each([
    ['12.5.5'],
    ['abc'],
    ['1e3'],
    [''],
    [null],
    [undefined],
  ])('throws TypeError for invalid amount %p', (amount) => {
    expect(() => formatMoney(amount, 'EUR')).toThrow(TypeError)
  })

  it('throws TypeError for a lowercase currency', () => {
    expect(() => formatMoney('12.50', 'eur')).toThrow(TypeError)
  })

  it.each([['EURO'], ['EU'], [''], [undefined], [840]])(
    'throws TypeError for invalid currency %p',
    (currency) => {
      expect(() => formatMoney('12.50', currency)).toThrow(TypeError)
    },
  )
})

describe('isValidAmount', () => {
  it.each([
    ['0'],
    ['12'],
    ['12.5'],
    [' 12.50 '],
    ['9999999999.99'],
  ])('accepts %p', (input) => {
    expect(isValidAmount(input)).toBe(true)
  })

  it.each([
    [12],
    [12.5],
    ['1.234'],
    ['-1'],
    [''],
    ['  '],
    ['1,50'],
    ['1e3'],
    ['.5'],
    ['5.'],
    ['12345678901'],
    [null],
    [undefined],
    ['+1'],
  ])('rejects %p', (input) => {
    expect(isValidAmount(input)).toBe(false)
  })
})

describe('toApiAmount', () => {
  it.each([
    ['12', '12.00'],
    ['12.5', '12.50'],
    ['12.50', '12.50'],
    ['007.1', '7.10'],
    ['000', '0.00'],
    ['0.5', '0.50'],
    [' 12.50 ', '12.50'],
  ])('normalizes %p to %p', (input, expected) => {
    expect(toApiAmount(input)).toBe(expected)
  })

  it.each([[12], ['1.234'], ['-1'], [''], [null]])('returns null for %p', (input) => {
    expect(toApiAmount(input)).toBeNull()
  })
})

describe('isValidRate', () => {
  it.each([['0.9231'], ['1'], ['999999.99999999']])('accepts %p', (input) => {
    expect(isValidRate(input)).toBe(true)
  })

  it.each([
    ['0'],
    ['0.00000000'],
    ['1.123456789'],
    ['1234567'],
    [0.9231],
    [1],
    ['-1'],
  ])('rejects %p', (input) => {
    expect(isValidRate(input)).toBe(false)
  })
})

describe('toApiRate', () => {
  it.each([
    [' 0.9231 ', '0.9231'],
    ['01.5', '1.5'],
    ['1', '1'],
  ])('normalizes %p to %p', (input, expected) => {
    expect(toApiRate(input)).toBe(expected)
  })

  it.each([['0'], [0.9231], ['1.123456789']])('returns null for %p', (input) => {
    expect(toApiRate(input)).toBeNull()
  })
})
