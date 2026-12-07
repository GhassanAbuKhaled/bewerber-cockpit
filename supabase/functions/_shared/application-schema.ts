/**
 * The short application: one zod schema, used twice.
 *   - Browser: instant feedback while typing.
 *   - Edge Function: the only validation that counts (never trust the client).
 * Error messages are German because applicants see them.
 */
import { z } from 'zod'
import { normalizePhone } from './phone.ts'

export const JOB_GROUPS = [
  'pflegefachkraft',
  'pflegehilfskraft',
  'betreuungskraft',
  'mfa',
  'sonstige',
] as const
export type JobGroup = (typeof JOB_GROUPS)[number]

export const JOB_GROUP_LABELS: Record<JobGroup, string> = {
  pflegefachkraft: 'Pflegefachkraft (examiniert)',
  pflegehilfskraft: 'Pflegehelfer:in / Pflegeassistenz',
  betreuungskraft: 'Betreuungskraft (§ 43b)',
  mfa: 'Medizinische:r Fachangestellte:r (MFA)',
  sonstige: 'Sonstiges / Quereinstieg',
}

export const EMPLOYMENT_TYPES = ['vollzeit', 'teilzeit'] as const
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number]

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  vollzeit: 'Vollzeit',
  teilzeit: 'Teilzeit',
}

/** Version of the consent text the applicant agreed to. Stored with every application. */
export const CONSENT_VERSION = '2026-12'

export const MESSAGE_MAX_LENGTH = 600
const MAX_START_DAYS_AHEAD = 730

const DAY_MS = 24 * 60 * 60 * 1000

/** "YYYY-MM-DD" that is not in the past (one day of slack for time zones) and at most 2 years ahead. */
function isPlausibleStartDate(isoDate: string): boolean {
  const start = Date.parse(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(start)) return false
  const now = Date.now()
  return start >= now - 2 * DAY_MS && start <= now + MAX_START_DAYS_AHEAD * DAY_MS
}

function requiredText(label: string, max: number) {
  return z
    .string({ error: `Bitte ${label} angeben.` })
    .trim()
    .min(1, { error: `Bitte ${label} angeben.` })
    .max(max, { error: `Bitte höchstens ${max} Zeichen.` })
}

export const applicationSchema = z.object({
  job_id: z.uuid({ error: 'Diese Stelle ist nicht gültig.' }),

  first_name: requiredText('Ihren Vornamen', 80),
  last_name: requiredText('Ihren Nachnamen', 80),

  phone: z
    .string({ error: 'Bitte Ihre Telefonnummer angeben.' })
    .trim()
    .min(1, { error: 'Bitte Ihre Telefonnummer angeben.' })
    .max(40, { error: 'Bitte eine gültige Telefonnummer angeben.' })
    .transform((value, ctx) => {
      const normalized = normalizePhone(value)
      if (normalized === null) {
        ctx.issues.push({
          code: 'custom',
          message: 'Bitte eine gültige Telefonnummer angeben, z. B. 0171 1234567.',
          input: value,
        })
        return z.NEVER
      }
      return normalized
    }),

  email: z
    .string({ error: 'Bitte Ihre E-Mail-Adresse angeben.' })
    .trim()
    .toLowerCase()
    .min(1, { error: 'Bitte Ihre E-Mail-Adresse angeben.' })
    .max(254, { error: 'Bitte eine gültige E-Mail-Adresse angeben.' })
    .pipe(z.email({ error: 'Bitte eine gültige E-Mail-Adresse angeben.' })),

  job_group: z.enum(JOB_GROUPS, { error: 'Bitte Ihre Berufsgruppe wählen.' }),

  experience_years: z
    .number({ error: 'Bitte Ihre Berufserfahrung in Jahren angeben.' })
    .int({ error: 'Bitte ganze Jahre angeben.' })
    .min(0, { error: 'Bitte eine Zahl ab 0 angeben.' })
    .max(60, { error: 'Bitte höchstens 60 Jahre angeben.' }),

  has_nursing_exam: z.boolean({ error: 'Bitte Ja oder Nein wählen.' }),

  employment_type: z.enum(EMPLOYMENT_TYPES, { error: 'Bitte Vollzeit oder Teilzeit wählen.' }),

  has_drivers_license: z.boolean({ error: 'Bitte Ja oder Nein wählen.' }),

  earliest_start: z
    .string({ error: 'Bitte Ihren frühesten Starttermin wählen.' })
    .pipe(z.iso.date({ error: 'Bitte Ihren frühesten Starttermin wählen.' }))
    .refine(isPlausibleStartDate, {
      error: 'Bitte ein Datum ab heute und innerhalb der nächsten zwei Jahre wählen.',
    }),

  message: z
    .string()
    .trim()
    .max(MESSAGE_MAX_LENGTH, { error: `Bitte höchstens ${MESSAGE_MAX_LENGTH} Zeichen.` })
    .nullish()
    .transform((value) => (value ? value : null)),

  // GDPR: consent must be an explicit "yes". The timestamp is set on the server.
  consent: z.literal(true, {
    error: 'Bitte stimmen Sie der Verarbeitung Ihrer Daten zu.',
  }),
})

/** What the form holds while the applicant is typing. */
export type ApplicationFormValues = z.input<typeof applicationSchema>
/** What we store: trimmed, phone in E.164, e-mail lower-cased. */
export type ApplicationInput = z.output<typeof applicationSchema>

/** First error message per field, ready to show next to the input. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {}
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? '_')
    if (!(field in result)) result[field] = issue.message
  }
  return result
}
