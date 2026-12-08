export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/** Current month in local time as 'YYYY-MM': currentMonth(new Date(2026, 0, 3)) -> '2026-01' */
export function currentMonth(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${now.getFullYear()}-${month}`
}

export function isValidMonth(value) {
  return typeof value === 'string' && MONTH_PATTERN.test(value)
}

/** Format an ISO date without a local-time shift: formatDate('2026-12-05') -> 'Dec 5, 2026' */
export function formatDate(isoDate, locale = 'en-US') {
  if (typeof isoDate !== 'string' || !ISO_DATE_PATTERN.test(isoDate)) {
    return isoDate
  }
  const [year, month, day] = isoDate.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}
