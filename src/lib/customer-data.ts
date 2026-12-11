/**
 * Everything the page "Onboarding" works out from the checked customer data:
 * what is still open after a person's decisions, where a quote sits in the
 * original text, and the fixed text template. No AI in here, and no React.
 */
import type { CustomerData, Entry, Field, FieldStatus, OpenPoint, Source } from '@shared/customer-data.ts'
import { SOURCES } from '@shared/customer-data.ts'
import { participantsOf } from '@/lib/participants'

/** A field a person has cleared no longer shows the status the workflow gave it. */
export type DisplayStatus = FieldStatus | 'geklaert'

export const STATUS_LABELS: Record<DisplayStatus, string> = {
  belegt: 'Im Text gefunden',
  widerspruch: 'Widerspruch',
  zitat_fehlt: 'Nicht im Text gefunden',
  fehlt: 'Fehlt',
  leer: 'Keine Angabe',
  geklaert: 'Von Hand geklärt',
}

/** Order of the statuses in the legend. */
const STATUS_ORDER: DisplayStatus[] = ['belegt', 'geklaert', 'widerspruch', 'zitat_fehlt', 'fehlt', 'leer']

/** Order of the open points: contradictions first, then quotes without a place, then gaps. */
const CARD_RANK: Partial<Record<FieldStatus, number>> = { widerspruch: 0, zitat_fehlt: 1, fehlt: 2 }

/** The one group that never reaches landing page or ads. */
const INTERNAL_GROUP = 'Intern'

/** "Gehalt: von", or just "Benefits" when group and field share a name. */
export function fieldLabel(field: Pick<Field, 'gruppe' | 'name'>): string {
  return field.name === field.gruppe ? field.gruppe : `${field.gruppe}: ${field.name}`
}

// ---------------------------------------------------------------------------
// Decisions: a person clears what the workflow marked
// ---------------------------------------------------------------------------

/**
 * What a person decided for one marked field.
 *
 * gewaehlt     picked one of the contradicting values
 * eingetragen  typed the value of a gap
 * geprueft     read the original text and confirmed the entry
 */
export interface Decision {
  wert: string
  art: 'gewaehlt' | 'eingetragen' | 'geprueft'
}

/** Decisions by field key. They live in the page only; nothing is stored. */
export type Decisions = Readonly<Record<string, Decision>>

/** A field as the page shows it, after the decisions. */
export interface FieldView extends Field {
  label: string
  entscheidung: Decision | null
  /** Marked by the workflow and not yet cleared by a person. */
  offen: boolean
  anzeigeStatus: DisplayStatus
}

/** An open point of the workflow together with the field it is about. */
export interface Question extends OpenPoint {
  field: FieldView
}

export interface Review {
  /** The public fields in the order of the workflow. */
  fields: FieldView[]
  /** Remarks made in confidence. They are shown apart and used nowhere. */
  intern: Entry[]
  /** Every field the workflow marked, open or cleared, in the order of the cards. */
  cards: FieldView[]
  /** Questions for the customer: only for points that are still open, in the order of the cards. */
  questions: Question[]
  /** How many fields have which status, for the legend. Statuses that do not occur are left out. */
  counts: Array<{ status: DisplayStatus; count: number }>
  /** How many quotes the workflow found in the original texts. */
  quotes: { found: number; total: number }
  openCount: number
  /** Nothing is open: the data may be used for landing page and ads. */
  ready: boolean
}

export function reviewOf(data: CustomerData, decisions: Decisions = {}): Review {
  const intern = data.felder.filter((field) => field.gruppe === INTERNAL_GROUP).flatMap((field) => field.angaben)

  const fields = data.felder
    .filter((field) => field.gruppe !== INTERNAL_GROUP)
    .map((field): FieldView => {
      // A decision only counts for a field the workflow marked.
      const entscheidung = field.markiert ? (decisions[field.key] ?? null) : null
      return {
        ...field,
        label: fieldLabel(field),
        entscheidung,
        offen: field.markiert && !entscheidung,
        anzeigeStatus: entscheidung ? 'geklaert' : field.status,
      }
    })

  const cards = fields
    .filter((field) => field.markiert)
    .sort((a, b) => (CARD_RANK[a.status] ?? 9) - (CARD_RANK[b.status] ?? 9))

  const questions = cards
    .filter((field) => field.offen)
    .flatMap((field): Question[] => {
      const point = data.offene_punkte.find((candidate) => candidate.feld === field.label)
      return point ? [{ ...point, field }] : []
    })

  const counts = STATUS_ORDER.map((status) => ({
    status,
    count: fields.filter((field) => field.anzeigeStatus === status).length,
  })).filter((entry) => entry.count > 0)

  const allEntries = [...fields.flatMap((field) => field.angaben), ...intern]
  const openCount = fields.filter((field) => field.offen).length

  return {
    fields,
    intern,
    cards,
    questions,
    counts,
    quotes: { found: allEntries.filter((entry) => entry.zitat_gefunden).length, total: allEntries.length },
    openCount,
    ready: openCount === 0,
  }
}

/** The values of a field as one text, e.g. for the decision "read and confirmed". */
export function joinedValue(field: Pick<Field, 'angaben'>): string {
  return field.angaben.map((entry) => entry.anzeige).join(', ')
}

// ---------------------------------------------------------------------------
// The message to the customer
// ---------------------------------------------------------------------------

/** How the message names a field: in the customer's words, not in the form's. */
const TOPICS: Record<string, string> = {
  einrichtung_name: 'Name der Einrichtung',
  einrichtung_art: 'Art der Einrichtung',
  stelle_titel: 'Bezeichnung der Stelle',
  stelle_arbeitszeit: 'Arbeitszeit',
  stelle_schichtmodell: 'Schichtmodell',
  stelle_beginn: 'Beginn',
  zielgruppe_muss: 'Voraussetzungen',
  zielgruppe_wunsch: 'Wunschprofil',
  benefits: 'Vorteile',
  gehalt_von: 'Einstiegsgehalt',
  gehalt_bis: 'Obere Gehaltsgrenze',
  gehalt_extras: 'Zuschläge und Extras',
  standort_ort: 'Ort',
  standort_plz: 'Postleitzahl',
  tonalitaet_anrede: 'Anrede in den Texten',
  tonalitaet_stil: 'Ton der Texte',
}

const AMOUNT = /^[\d.]+ €$/
const SALARY = new Set(['gehalt_von', 'gehalt_bis'])

/** "Im Fragebogen haben Sie 3.600 € angegeben, im Gespräch 3.800 €. …", or null when the values do not fit it. */
function contradiction(field: FieldView): string | null {
  const [fragebogen, gespraech] = SOURCES.map((source) => field.angaben.filter((entry) => entry.quelle === source))
  if (fragebogen.length !== 1 || gespraech.length !== 1) return null
  const show = (entry: Entry) => (AMOUNT.test(entry.anzeige) ? entry.anzeige : `„${entry.anzeige}“`)
  const ask = SALARY.has(field.key) ? 'Mit welchem Betrag dürfen wir werben?' : 'Welche Angabe stimmt?'
  return `Im Fragebogen haben Sie ${show(fragebogen[0])} angegeben, im Gespräch ${show(gespraech[0])}. ${ask}`
}

const NUMBERS = ['', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf']

/**
 * The ready-made message to the customer. A fixed template; a person sends it.
 * It greets the customer and signs with the agency's name from the list of
 * participants in the transcript, when there is one.
 */
export function customerMessage(questions: Question[], transcript: string): string {
  const people = participantsOf(transcript)
  const customer = people.find((person) => !person.agentur)?.name
  const agent = people.find((person) => person.agentur)?.name
  const count =
    questions.length === 1 ? 'eine kurze Frage' : `${NUMBERS[questions.length] ?? questions.length} kurze Fragen`

  const lines = questions.map((point, index) => {
    const question = (point.art === 'Widerspruch' && contradiction(point.field)) || point.frage
    return `${index + 1}. ${TOPICS[point.field.key] ?? point.feld}: ${question}`
  })

  return [
    customer ? `Guten Tag ${customer},` : 'Guten Tag,',
    '',
    `vielen Dank für das Gespräch und den ausgefüllten Fragebogen. Damit Landingpage und Anzeigen von Anfang an stimmen, haben wir noch ${count}:`,
    '',
    ...lines,
    '',
    'Eine kurze Antwort genügt, danach legen wir direkt los.',
    '',
    'Viele Grüße',
    ...(agent ? [agent] : []),
  ].join('\n')
}

// ---------------------------------------------------------------------------
// Proof: where does a quote sit in the original text?
// ---------------------------------------------------------------------------

/** One stretch of an original text that at least one entry quotes. */
export interface Passage {
  id: string
  from: number
  to: number
  /** Quoted by a remark made in confidence. */
  vertraulich: boolean
}

export interface Proof {
  /** The passages of each text, in the order of the text. They never overlap. */
  passages: Record<Source, Passage[]>
  /** The passage an entry quotes, or null when its quote is not in the text. */
  passageOf(entry: Entry): Passage | null
}

/**
 * Looks for a quote the way the workflow's check does: upper and lower case
 * and extra white space do not count.
 */
function findQuote(text: string, quote: string): { from: number; to: number } | null {
  const words = quote
    .trim()
    .split(/\s+/)
    .filter((word) => word !== '')
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (words.length === 0) return null
  const match = new RegExp(words.join('\\s+'), 'i').exec(text)
  return match ? { from: match.index, to: match.index + match[0].length } : null
}

export function locateQuotes(data: CustomerData): Proof {
  const confidential = new Set(
    data.felder.filter((field) => field.gruppe === INTERNAL_GROUP).flatMap((field) => field.angaben),
  )
  const byEntry = new Map<Entry, Passage>()
  const passages = {} as Record<Source, Passage[]>

  SOURCES.forEach((source, sourceIndex) => {
    const hits = data.felder
      .flatMap((field) => field.angaben)
      .filter((entry) => entry.quelle === source && entry.zitat_gefunden)
      .map((entry) => ({ entry, place: findQuote(data.quellen[source], entry.zitat) }))
      .filter((hit): hit is { entry: Entry; place: { from: number; to: number } } => hit.place !== null)
      .sort((a, b) => a.place.from - b.place.from)

    // Quotes that overlap become one passage, so the text is marked once.
    const merged: Array<{ from: number; to: number; entries: Entry[] }> = []
    for (const { entry, place } of hits) {
      const last = merged.at(-1)
      if (last && place.from < last.to) {
        last.to = Math.max(last.to, place.to)
        last.entries.push(entry)
      } else {
        merged.push({ ...place, entries: [entry] })
      }
    }

    passages[source] = merged.map((block, index) => {
      const passage: Passage = {
        id: `beleg-${sourceIndex + 1}-${index + 1}`,
        from: block.from,
        to: block.to,
        vertraulich: block.entries.some((entry) => confidential.has(entry)),
      }
      for (const entry of block.entries) byEntry.set(entry, passage)
      return passage
    })
  })

  return { passages, passageOf: (entry) => byEntry.get(entry) ?? null }
}

/** Cuts a text into plain parts and passages, in order, for display. */
export function splitByPassages(text: string, passages: Passage[]): Array<{ text: string; passage: Passage | null }> {
  const parts: Array<{ text: string; passage: Passage | null }> = []
  let end = 0
  for (const passage of passages) {
    if (passage.from > end) parts.push({ text: text.slice(end, passage.from), passage: null })
    parts.push({ text: text.slice(passage.from, passage.to), passage })
    end = passage.to
  }
  if (end < text.length) parts.push({ text: text.slice(end), passage: null })
  return parts
}

// ---------------------------------------------------------------------------
// "Daraus entsteht": a fixed text template, without AI
// ---------------------------------------------------------------------------

/** Stands in the template wherever a field is still open. */
export const OPEN = '[noch offen]'

export interface Preview {
  /** Headline of the landing page. */
  ueberschrift: string
  anzeigentext: string
  /** Sender of the ad: the facility. */
  absender: string
  ort: string
}

/**
 * Fills the template with the public fields. A field that is still marked
 * stays open; a field a person cleared uses the person's value. The template
 * does not know the confidential remarks at all.
 */
export function buildPreview(fields: FieldView[]): Preview {
  const byKey = new Map(fields.map((field) => [field.key, field]))
  const value = (key: string): string => {
    const field = byKey.get(key)
    if (!field) return OPEN
    if (field.entscheidung) return field.entscheidung.wert
    if (field.markiert || field.angaben.length === 0) return OPEN
    return field.liste ? joinedValue(field) : field.angaben[0].anzeige
  }

  const anrede = value('tonalitaet_anrede')
  const dich = anrede === 'du' ? 'dich' : anrede === 'Sie' ? 'Sie' : OPEN

  return {
    ueberschrift: `${value('stelle_titel')} in ${value('standort_ort')}, ab ${value('gehalt_von')} im Monat`,
    anzeigentext: `${value('einrichtung_name')} in ${value('standort_ort')} sucht ${dich} als ${value('stelle_titel')}. Gehalt: ab ${value('gehalt_von')} brutto im Monat. Schichtmodell: ${value('stelle_schichtmodell')}. Vorteile: ${value('benefits')}.`,
    absender: value('einrichtung_name'),
    ort: value('standort_ort'),
  }
}

/** Cuts a template text at every open place, so the page can highlight them. */
export function splitOpen(text: string): Array<{ text: string; open: boolean }> {
  return text
    .split(OPEN)
    .flatMap((part, index) =>
      index === 0
        ? [{ text: part, open: false }]
        : [
            { text: 'noch offen', open: true },
            { text: part, open: false },
          ],
    )
    .filter((part) => part.text !== '')
}
