import { describe, expect, it } from 'vitest'
import { applicationSchema } from '@shared/application-schema.ts'
import { informal } from './informal'

const FORMAL = /\b(Sie|Ihr|Ihre|Ihren|Ihrer|Ihrem)\b/

function schemaMessages(input: unknown): string[] {
  const result = applicationSchema.safeParse(input)
  return result.success ? [] : result.error.issues.map((issue) => issue.message)
}

describe('informal', () => {
  it('turns the formal pronouns of the schema into "du"', () => {
    expect(informal('Bitte Ihren Vornamen angeben.')).toBe('Bitte deinen Vornamen angeben.')
    expect(informal('Bitte Ihre Telefonnummer angeben.')).toBe('Bitte deine Telefonnummer angeben.')
    expect(informal('Bitte stimmen Sie der Verarbeitung Ihrer Daten zu.')).toBe(
      'Bitte stimme der Verarbeitung deiner Daten zu.',
    )
  })

  it('handles the messages of the Edge Function', () => {
    expect(informal('Bitte prüfen Sie Ihre Angaben.')).toBe('Bitte prüfe deine Angaben.')
    expect(informal('Zu viele Bewerbungen in kurzer Zeit. Bitte versuchen Sie es in einigen Minuten erneut.')).toBe(
      'Zu viele Bewerbungen in kurzer Zeit. Bitte versuche es in einigen Minuten erneut.',
    )
  })

  it('keeps the capital letter at the start of a sentence', () => {
    expect(informal('Ihre Bewerbung konnte gerade nicht gespeichert werden. Bitte versuchen Sie es erneut.')).toBe(
      'Deine Bewerbung konnte gerade nicht gespeichert werden. Bitte versuche es erneut.',
    )
  })

  it('leaves messages without a formal pronoun alone', () => {
    const message = 'Bitte eine gültige Telefonnummer angeben, z. B. 0171 1234567.'
    expect(informal(message)).toBe(message)
  })

  it('leaves no formal pronoun in any message the schema can produce', () => {
    const messages = [
      ...schemaMessages({}),
      ...schemaMessages({
        job_id: 'keine-uuid',
        first_name: '',
        last_name: 'x'.repeat(200),
        phone: 'abc',
        email: 'keine-mail',
        job_group: 'unbekannt',
        experience_years: 99,
        has_nursing_exam: 'vielleicht',
        employment_type: 'minijob',
        has_drivers_license: null,
        earliest_start: '2000-01-01',
        message: 'x'.repeat(2000),
        consent: false,
      }),
    ]
    expect(messages.length).toBeGreaterThan(10)
    for (const message of messages) {
      expect(informal(message), message).not.toMatch(FORMAL)
    }
  })
})
