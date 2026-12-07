/** Date and time formatting for German readers. */

const DATE = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
const DATE_TIME = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const RELATIVE = new Intl.RelativeTimeFormat('de-DE', { numeric: 'auto' })

/** "07.12.2026" */
export function formatDate(value: string | Date): string {
  return DATE.format(typeof value === 'string' ? new Date(value) : value)
}

/** "07.12.2026, 11:02 Uhr" */
export function formatDateTime(value: string | Date): string {
  return `${DATE_TIME.format(typeof value === 'string' ? new Date(value) : value)} Uhr`
}

/** "vor 3 Tagen", "gestern", "vor 25 Minuten" */
export function formatRelative(value: string | Date, now: Date = new Date()): string {
  const date = typeof value === 'string' ? new Date(value) : value
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000)
  const abs = Math.abs(seconds)
  if (abs < 60) return 'gerade eben'
  if (abs < 3600) return RELATIVE.format(Math.round(seconds / 60), 'minute')
  if (abs < 86_400) return RELATIVE.format(Math.round(seconds / 3600), 'hour')
  if (abs < 30 * 86_400) return RELATIVE.format(Math.round(seconds / 86_400), 'day')
  return formatDate(date)
}

/** Local calendar date as "YYYY-MM-DD", for <input type="date">. */
export function toIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}

/**
 * E.164 number for reading: "+4917139200015" becomes "+49 171 39200015".
 * Only German mobile numbers are grouped; everything else stays as stored.
 */
export function formatPhone(e164: string): string {
  const mobile = /^\+49(1\d{2})(\d+)$/.exec(e164)
  return mobile ? `+49 ${mobile[1]} ${mobile[2]}` : e164
}
