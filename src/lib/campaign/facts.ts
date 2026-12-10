/**
 * The confirmed facts of a campaign: what step 3 read from questionnaire and
 * call, after a person cleared every open point. Landing page and creatives
 * are built from these facts only, and every fact keeps the quotes that
 * prove it.
 *
 * Only type imports from the customer-data modules: the landing page bundle
 * includes this file and must stay free of zod and the Cockpit code.
 */
import type { CustomerData, Source } from '@shared/customer-data.ts'
import type { Decision, Decisions } from '@/lib/customer-data'

/** The one group that never reaches landing page or ads (same rule as step 3). */
const INTERNAL_GROUP = 'Intern'

export interface Beleg {
  quelle: Source
  zitat: string
  /** The value this quote proves, as shown. */
  wert: string
}

export interface Fakt {
  key: string
  /** "Gehalt: von", or just "Benefits". */
  label: string
  /** One value, or several for a list field (benefits). */
  werte: string[]
  /** The value as a number where the field holds one (salary), for the count-up. */
  zahl: number | null
  belege: Beleg[]
  /** Set when a person cleared the field in step 3. */
  geklaert: Decision | null
}

export type Fakten = Readonly<Record<string, Fakt>>

/** One sentence the customer really said in the call, for the quote on the landing page. */
export interface Zitat {
  text: string
  sprecher: string
  rolle: string | null
  /** The field whose quote led to this sentence. */
  key: string
}

/** Same label as on the page "Onboarding". */
function labelOf(field: { gruppe: string; name: string }): string {
  return field.name === field.gruppe ? field.gruppe : `${field.gruppe}: ${field.name}`
}

/** "3.800 €" or 3800 → 3800. Anything else is not a plain amount. */
export function amountOf(value: string | number): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const match = /^\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?\s*(?:€|Euro)?\s*$/.exec(value)
  return match ? Number(match[1].replaceAll('.', '')) : null
}

/**
 * Turns the checked customer data and a person's decisions into facts.
 * A field that is still open is left out, and so is anything said in confidence.
 */
export function confirmedFacts(data: CustomerData, decisions: Decisions): Fakten {
  const facts: Record<string, Fakt> = {}

  for (const field of data.felder) {
    if (field.gruppe === INTERNAL_GROUP) continue
    const decision = field.markiert ? (decisions[field.key] ?? null) : null
    // Still open: not a fact yet.
    if (field.markiert && !decision) continue

    const entries = field.angaben
    let werte: string[]
    let belege = entries
    let zahl: number | null

    if (decision && decision.art !== 'geprueft') {
      werte = [decision.wert]
      // A picked value keeps the quote it came from; a typed value has none.
      belege = decision.art === 'gewaehlt' ? entries.filter((entry) => entry.anzeige === decision.wert) : []
      zahl = amountOf(decision.wert)
    } else {
      if (entries.length === 0) continue
      werte = field.liste ? [...new Set(entries.map((entry) => entry.anzeige))] : [entries[0].anzeige]
      zahl = field.liste ? null : amountOf(entries[0].wert)
    }

    facts[field.key] = {
      key: field.key,
      label: labelOf(field),
      werte,
      zahl,
      belege: belege.map((entry) => ({ quelle: entry.quelle, zitat: entry.zitat, wert: entry.anzeige })),
      geklaert: decision,
    }
  }
  return facts
}

/** Lower case, single spaces: how a quote is looked for in the transcript. */
function normalise(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim()
}

/** Fields whose quotes make a good sentence on the landing page, best first. */
const QUOTE_ORDER = ['gehalt_von', 'benefits', 'zielgruppe_wunsch', 'stelle_schichtmodell', 'stelle_arbeitszeit']

/** Speakers from the agency side are never quoted as the customer. */
const AGENCY_ROLE = /kundenbetreu|agentur|berat/i

/**
 * Sentences the customer really said, for the quote on the landing page.
 *
 * A candidate is the whole turn of the call that contains the quote of a
 * confirmed fact, word for word. A turn that also contains anything said in
 * confidence is never used.
 */
export function quoteCandidates(data: CustomerData, facts: Fakten): Zitat[] {
  const transcript = data.quellen['Gespräch']
  const lines = transcript.split('\n').map((line) => line.trim())

  // "Teilnehmer: Maren Petersen (Pflegedienstleitung), Jonas Weber (Kundenbetreuer)"
  const roles = new Map<string, string>()
  const participants = lines.find((line) => /^teilnehmer(innen)?:/i.test(line))
  for (const person of participants?.replace(/^[^:]*:/, '').split(',') ?? []) {
    const match = /^\s*(.+?)\s*\((.+)\)\s*$/.exec(person)
    if (match) roles.set(match[1], match[2])
  }

  const confidential = data.felder
    .filter((field) => field.gruppe === INTERNAL_GROUP)
    .flatMap((field) => field.angaben.flatMap((entry) => [entry.zitat, entry.anzeige]))
    .map(normalise)
    .filter((text) => text !== '')

  const ordered = [
    ...QUOTE_ORDER.map((key) => facts[key]).filter((fact) => fact !== undefined),
    ...Object.values(facts).filter((fact) => !QUOTE_ORDER.includes(fact.key)),
  ]

  const found: Zitat[] = []
  for (const fact of ordered) {
    for (const beleg of fact.belege) {
      if (beleg.quelle !== 'Gespräch') continue
      const quote = normalise(beleg.zitat)
      const line = lines.find((candidate) => normalise(candidate).includes(quote))
      const match = line ? /^([^:]{2,60}):\s*(.+)$/.exec(line) : null
      if (!match) continue
      const [, sprecher, text] = match
      const rolle = roles.get(sprecher.trim()) ?? null
      if (rolle && AGENCY_ROLE.test(rolle)) continue
      if (confidential.some((secret) => normalise(text).includes(secret) || secret.includes(normalise(text)))) continue
      if (found.some((zitat) => zitat.text === text.trim())) continue
      found.push({ text: text.trim(), sprecher: sprecher.trim(), rolle, key: fact.key })
    }
  }
  return found
}
