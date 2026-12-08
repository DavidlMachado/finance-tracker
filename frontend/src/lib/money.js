export const AMOUNT_PATTERN = /^\d{1,10}(\.\d{1,2})?$/
export const RATE_PATTERN = /^\d{1,6}(\.\d{1,8})?$/

const DISPLAY_AMOUNT_PATTERN = /^-?\d+(\.\d+)?$/
const CURRENCY_PATTERN = /^[A-Z]{3}$/

const formatters = new Map()

function getFormatter(locale, currency) {
  const key = `${locale}|${currency}`
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    formatters.set(key, formatter)
  }
  return formatter
}

/** Format an API money string for display: formatMoney('1234.50','EUR') -> '€1,234.50' */
export function formatMoney(amount, currency, locale = 'en-US') {
  if (typeof amount !== 'string' || !DISPLAY_AMOUNT_PATTERN.test(amount)) {
    throw new TypeError('formatMoney: amount must be a decimal string')
  }
  if (typeof currency !== 'string' || !CURRENCY_PATTERN.test(currency)) {
    throw new TypeError('formatMoney: currency must be a 3-letter uppercase ISO 4217 code')
  }
  // Intl formats the decimal string exactly; no float conversion happens here.
  return getFormatter(locale, currency).format(amount)
}

export function isValidAmount(input) {
  return typeof input === 'string' && AMOUNT_PATTERN.test(input.trim())
}

export function toApiAmount(input) {
  if (!isValidAmount(input)) return null
  const [integerPart, fractionPart = ''] = input.trim().split('.')
  const integer = integerPart.replace(/^0+(?=\d)/, '')
  return `${integer}.${fractionPart.padEnd(2, '0')}`
}

export function isValidRate(input) {
  if (typeof input !== 'string') return false
  const trimmed = input.trim()
  return RATE_PATTERN.test(trimmed) && /[1-9]/.test(trimmed)
}

export function toApiRate(input) {
  if (!isValidRate(input)) return null
  return input.trim().replace(/^0+(?=\d)/, '')
}
