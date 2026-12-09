/**
 * Customer data read from a questionnaire and an onboarding call: what the
 * page "Onboarding" sends, and what the n8n workflow "Kundendaten auslesen"
 * answers with. One definition for the browser and the Edge Function.
 *
 * The field names are German because the workflow and the page are.
 */
import { z } from 'zod'

/** The two texts the workflow reads. Every entry names one of them as its source. */
export const SOURCES = ['Fragebogen', 'Gespräch'] as const
export type Source = (typeof SOURCES)[number]

/** Same limit as the workflow: it cuts each text after this many characters. */
export const MAX_TEXT_LENGTH = 20_000

const text = (name: string) =>
  z
    .string({ error: `Bitte den Text für „${name}“ einfügen.` })
    .trim()
    .min(1, `Bitte den Text für „${name}“ einfügen.`)
    .max(MAX_TEXT_LENGTH, `Der Text für „${name}“ ist zu lang (höchstens 20.000 Zeichen).`)

/** What the page sends. */
export const onboardingTextsSchema = z.object({
  fragebogen: text('Fragebogen'),
  transkript: text('Transkript'),
})
export type OnboardingTexts = z.infer<typeof onboardingTextsSchema>

/** One statement about a field: the value, where it comes from, and the quote that proves it. */
const entrySchema = z.object({
  wert: z.union([z.string(), z.number()]),
  quelle: z.enum(SOURCES),
  zitat: z.string(),
  /** The value as it is shown, e.g. "3.600 €". */
  anzeige: z.string(),
  /** Set by code in the workflow: is the quote really in the source it names? */
  zitat_gefunden: z.boolean(),
})

/**
 * belegt       every quote was found in the text
 * widerspruch  the sources name different values; a person decides
 * zitat_fehlt  a quote is not in the text; a person reads the original
 * fehlt        a required field without any statement; the customer is asked
 * leer         an optional field without any statement
 */
export const FIELD_STATUSES = ['belegt', 'widerspruch', 'zitat_fehlt', 'fehlt', 'leer'] as const

const fieldSchema = z.object({
  key: z.string(),
  gruppe: z.string(),
  name: z.string(),
  /** true: several entries are normal (benefits). false: exactly one value is expected. */
  liste: z.boolean(),
  verwendung: z.string(),
  status: z.enum(FIELD_STATUSES),
  /** A marked field is not used for landing page and ads until a person has cleared it. */
  markiert: z.boolean(),
  angaben: z.array(entrySchema),
})

const openPointSchema = z.object({
  feld: z.string(),
  art: z.enum(['Fehlt', 'Widerspruch']),
  /** The question for the customer, written by code in the workflow. */
  frage: z.string(),
})

/** What the workflow answers with. The Edge Function checks it before the page sees it. */
export const customerDataSchema = z.object({
  felder: z.array(fieldSchema).min(1),
  offene_punkte: z.array(openPointSchema),
  /** The two texts exactly as the AI saw them, so every quote can be shown in its place. */
  quellen: z.object({ Fragebogen: z.string(), Gespräch: z.string() }),
})

export type Entry = z.infer<typeof entrySchema>
export type Field = z.infer<typeof fieldSchema>
export type FieldStatus = Field['status']
export type OpenPoint = z.infer<typeof openPointSchema>
export type CustomerData = z.infer<typeof customerDataSchema>
