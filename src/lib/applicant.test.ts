import { describe, expect, it } from 'vitest'
import { findSubmitted, fullName } from './applicant'

const AT = Date.parse('2026-12-07T10:00:00.000Z')
const submission = { firstName: 'Lena', lastName: 'Hartmann', at: AT }

function row(first_name: string, last_name: string, created_at: string) {
  return { first_name, last_name, created_at }
}

describe('fullName', () => {
  it('joins first and last name', () => {
    expect(fullName({ first_name: 'Mehmet', last_name: 'Yıldız' })).toBe('Mehmet Yıldız')
  })
})

describe('findSubmitted', () => {
  it('finds nothing before anything was sent or loaded', () => {
    expect(findSubmitted(undefined, submission)).toBeUndefined()
    expect(findSubmitted([row('Lena', 'Hartmann', '2026-12-07T10:00:01.000Z')], null)).toBeUndefined()
  })

  it('matches the applicant that was just sent', () => {
    const rows = [
      row('Anna', 'Becker', '2026-12-07T10:00:01.000Z'),
      row('Lena', 'Hartmann', '2026-12-07T10:00:01.000Z'),
    ]
    expect(findSubmitted(rows, submission)).toBe(rows[1])
  })

  it('ignores an older application of someone with the same name', () => {
    expect(findSubmitted([row('Lena', 'Hartmann', '2026-12-01T09:00:00.000Z')], submission)).toBeUndefined()
  })

  it('tolerates a server clock that is a little behind', () => {
    expect(findSubmitted([row('Lena', 'Hartmann', '2026-12-07T09:59:10.000Z')], submission)).toBeDefined()
  })
})
