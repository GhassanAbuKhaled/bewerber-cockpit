import { describe, expect, it } from 'vitest'
import { addDays, formatDate, formatPhone, formatRelative, toIsoDate } from './format'

const NOW = new Date('2026-12-07T10:00:00Z')

describe('formatRelative', () => {
  it.each([
    ['2026-12-07T09:59:40Z', 'gerade eben'],
    ['2026-12-07T09:35:00Z', 'vor 25 Minuten'],
    ['2026-12-07T07:00:00Z', 'vor 3 Stunden'],
    ['2026-12-06T10:00:00Z', 'gestern'],
    ['2026-12-04T10:00:00Z', 'vor 3 Tagen'],
  ])('formats %s as "%s"', (value, expected) => {
    expect(formatRelative(value, NOW)).toBe(expected)
  })

  it('switches to the date after about a month', () => {
    expect(formatRelative('2026-10-01T10:00:00Z', NOW)).toBe(formatDate('2026-10-01T10:00:00Z'))
  })
})

describe('toIsoDate / addDays', () => {
  it('formats the local calendar day for date inputs', () => {
    expect(toIsoDate(new Date(2026, 11, 7))).toBe('2026-12-07')
    expect(toIsoDate(new Date(2027, 0, 5))).toBe('2027-01-05')
  })

  it('adds days across month and year borders without changing the input', () => {
    const start = new Date(2026, 11, 20)
    expect(toIsoDate(addDays(start, 30))).toBe('2027-01-19')
    expect(toIsoDate(start)).toBe('2026-12-20')
  })
})

describe('formatPhone', () => {
  it('groups German mobile numbers for reading', () => {
    expect(formatPhone('+4917139200015')).toBe('+49 171 39200015')
    expect(formatPhone('+491760406901')).toBe('+49 176 0406901')
  })

  it('leaves other numbers as stored', () => {
    expect(formatPhone('+4940123456')).toBe('+4940123456')
    expect(formatPhone('+43660123456')).toBe('+43660123456')
  })
})
