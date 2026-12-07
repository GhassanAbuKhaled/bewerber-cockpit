import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applicationSchema, fieldErrors } from './application-schema.ts'

const TODAY = new Date('2026-12-07T10:00:00Z')

function validInput(overrides: Record<string, unknown> = {}) {
  return {
    job_id: 'a1000000-0000-4000-8000-000000000001',
    first_name: 'Anna',
    last_name: 'Becker',
    phone: '0171 3920011',
    email: 'anna.becker@example.com',
    job_group: 'pflegefachkraft',
    experience_years: 8,
    has_nursing_exam: true,
    employment_type: 'vollzeit',
    has_drivers_license: true,
    earliest_start: '2027-01-15',
    message: 'Fachweiterbildung Intensivpflege.',
    consent: true,
    ...overrides,
  }
}

function errorsFor(overrides: Record<string, unknown>) {
  const result = applicationSchema.safeParse(validInput(overrides))
  if (result.success) throw new Error('expected validation to fail')
  return fieldErrors(result.error)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(TODAY)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('applicationSchema: valid input', () => {
  it('accepts a complete application', () => {
    const result = applicationSchema.safeParse(validInput())
    expect(result.success).toBe(true)
  })

  it('normalises the phone number to E.164', () => {
    const data = applicationSchema.parse(validInput({ phone: '0171/39 200 11' }))
    expect(data.phone).toBe('+491713920011')
  })

  it('trims names and lower-cases the e-mail address', () => {
    const data = applicationSchema.parse(
      validInput({ first_name: '  Anna ', last_name: ' Becker  ', email: '  Anna.Becker@Example.COM ' }),
    )
    expect(data.first_name).toBe('Anna')
    expect(data.last_name).toBe('Becker')
    expect(data.email).toBe('anna.becker@example.com')
  })

  it.each([undefined, null, '', '   '])('stores a missing message (%j) as null', (message) => {
    const data = applicationSchema.parse(validInput({ message }))
    expect(data.message).toBeNull()
  })

  it('accepts zero years of experience (career changers)', () => {
    expect(applicationSchema.safeParse(validInput({ experience_years: 0 })).success).toBe(true)
  })

  it('accepts today as the earliest start date', () => {
    expect(applicationSchema.safeParse(validInput({ earliest_start: '2026-12-07' })).success).toBe(true)
  })

  it('drops fields that are not part of the form', () => {
    const data = applicationSchema.parse(validInput({ score: 100, status: 'eingestellt', client_id: 'x' }))
    expect(data).not.toHaveProperty('score')
    expect(data).not.toHaveProperty('status')
    expect(data).not.toHaveProperty('client_id')
  })
})

describe('applicationSchema: invalid input', () => {
  it('requires the GDPR consent to be an explicit yes', () => {
    expect(errorsFor({ consent: false }).consent).toBe(
      'Bitte stimmen Sie der Verarbeitung Ihrer Daten zu.',
    )
    expect(errorsFor({ consent: undefined })).toHaveProperty('consent')
    expect(errorsFor({ consent: 'true' })).toHaveProperty('consent')
  })

  it.each([
    ['first_name', ''],
    ['first_name', '   '],
    ['last_name', ''],
    ['first_name', 'A'.repeat(81)],
  ])('rejects %s = %j', (field, value) => {
    expect(errorsFor({ [field]: value })).toHaveProperty(field)
  })

  it.each(['', 'ruf mich an', '0171 39', '171 3920011'])('rejects the phone number %j', (phone) => {
    expect(errorsFor({ phone })).toHaveProperty('phone')
  })

  it.each(['', 'anna', 'anna@', 'anna@example', '@example.com'])('rejects the e-mail %j', (email) => {
    expect(errorsFor({ email })).toHaveProperty('email')
  })

  it('rejects an unknown job group and employment type', () => {
    expect(errorsFor({ job_group: 'chefarzt' })).toHaveProperty('job_group')
    expect(errorsFor({ employment_type: 'minijob' })).toHaveProperty('employment_type')
  })

  it.each([-1, 61, 2.5, '8', null])('rejects experience_years = %j', (experience_years) => {
    expect(errorsFor({ experience_years })).toHaveProperty('experience_years')
  })

  it('requires yes/no answers to be real booleans', () => {
    expect(errorsFor({ has_nursing_exam: undefined })).toHaveProperty('has_nursing_exam')
    expect(errorsFor({ has_drivers_license: 'ja' })).toHaveProperty('has_drivers_license')
  })

  it.each([
    ['in the past', '2026-11-01'],
    ['more than two years ahead', '2029-01-01'],
    ['not a date', 'bald'],
    ['wrong format', '15.01.2027'],
    ['impossible date', '2027-02-30'],
    ['empty', ''],
  ])('rejects an earliest start date that is %s', (_label, earliest_start) => {
    expect(errorsFor({ earliest_start })).toHaveProperty('earliest_start')
  })

  it('rejects a message that is too long', () => {
    expect(errorsFor({ message: 'x'.repeat(601) })).toHaveProperty('message')
  })

  it('rejects a job id that is not a UUID', () => {
    expect(errorsFor({ job_id: '1 or 1=1' })).toHaveProperty('job_id')
  })

  it('reports every broken field at once, with German messages', () => {
    const errors = errorsFor({ first_name: '', phone: 'x', consent: false })
    expect(Object.keys(errors).sort()).toEqual(['consent', 'first_name', 'phone'])
    expect(errors.first_name).toBe('Bitte Ihren Vornamen angeben.')
  })

  it('rejects input that is not an object', () => {
    expect(applicationSchema.safeParse(null).success).toBe(false)
    expect(applicationSchema.safeParse('text').success).toBe(false)
  })
})
