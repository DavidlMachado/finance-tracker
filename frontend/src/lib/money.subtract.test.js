import { subtractMoney } from './money.js'

describe('subtractMoney', () => {
  it.each([
    ['0.00', '0.00', '0.00'],
    ['100.00', '100.00', '0.00'],
    ['10.00', '10.05', '-0.05'],
    ['2500.00', '1320.45', '1179.55'],
    ['1320.45', '2500.00', '-1179.55'],
    ['99999999999999999.99', '0.01', '99999999999999999.98'],
    ['-5.00', '5.00', '-10.00'],
    ['12.5', '0.25', '12.25'],
    ['-0.00', '0.00', '0.00'],
  ])('subtracts %s - %s = %s', (a, b, expected) => {
    expect(subtractMoney(a, b)).toBe(expected)
  })

  it.each([
    [12.5, '1.00'],
    ['1.00', 12.5],
    [null, '1.00'],
    ['1.001', '1.00'],
    ['1.00', '1.'],
    ['', '1.00'],
    ['abc', '1.00'],
    ['1,00', '1.00'],
  ])('throws TypeError for invalid input %p and %p', (a, b) => {
    expect(() => subtractMoney(a, b)).toThrow(TypeError)
  })
})
