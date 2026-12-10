/**
 * What landing page, ads and creatives say, built from the confirmed facts.
 * Fixed layouts with slots: a section whose facts are missing is null and
 * is not shown. Nothing in here is invented; every text names its fields.
 */
import type { Fakten, Zitat } from './facts'
import {
  AD_PATTERNS,
  ALLTAG_PATTERNS,
  ANGLES,
  euro,
  fill,
  pick,
  salaryAmounts,
  slotsOf,
  withMwd,
  type Anrede,
  type Angle,
  type Pattern,
  type Slots,
  type Text,
} from './patterns'

export type { Text } from './patterns'

/** The human choices of step 4. Ids point at options; null means "none". */
export interface Auswahl {
  heroZeile: string | null
  alltag: string | null
  /** Index into the quote candidates, null: no quote on the page. */
  zitat: number | null
  anzeigen: Record<Angle, string | null>
  /** Creatives that go into the campaign, as "gehalt-1x1". */
  creatives: string[]
}

export const FORMATS = [
  { id: '1x1', width: 1080, height: 1080, label: 'Feed 1:1' },
  { id: '4x5', width: 1080, height: 1350, label: 'Feed 4:5' },
  { id: '9x16', width: 1080, height: 1920, label: 'Story und Reel 9:16' },
] as const
export type Format = (typeof FORMATS)[number]
export type FormatId = Format['id']

export const CTA_AD = 'Jetzt bewerben'
export const CTA_PAGE = 'In 60 Sekunden bewerben'

/** "du" or "Sie" from the tone field. Without it the page says "Sie", the neutral choice. */
export function anredeOf(facts: Fakten): { anrede: Anrede; ausDaten: boolean } {
  const value = facts.tonalitaet_anrede?.werte[0]?.trim().toLowerCase()
  if (value === 'du') return { anrede: 'du', ausDaten: true }
  if (value === 'sie') return { anrede: 'Sie', ausDaten: true }
  return { anrede: 'Sie', ausDaten: false }
}

export interface Option {
  id: string
  text: Text
}

/** The line under the hero headline: the salary or one benefit. A person picks it. */
export function heroOptions(facts: Fakten, slots: Slots = slotsOf(facts)): Option[] {
  const options: Option[] = []
  const salary = slots.gehalt_von
    ? fill('ab {gehalt_von} brutto im Monat', slots)
    : fill('{gehalt} brutto im Monat', slots)
  if (salary) options.push({ id: 'gehalt', text: salary })
  facts.benefits?.werte.forEach((value, index) =>
    options.push({ id: `benefit-${index}`, text: { text: value, keys: ['benefits'] } }),
  )
  facts.gehalt_extras?.werte.forEach((value, index) =>
    options.push({ id: `extra-${index}`, text: { text: value, keys: ['gehalt_extras'] } }),
  )
  return options
}

function patternOptions(patterns: Pattern[], slots: Slots, anrede: Anrede): Option[] {
  return patterns.flatMap((pattern) => {
    const text = fill(pick(pattern, anrede), slots, pattern.id)
    return text ? [{ id: pattern.id, text }] : []
  })
}

export function alltagOptions(facts: Fakten, anrede: Anrede, slots: Slots = slotsOf(facts)): Option[] {
  return patternOptions(ALLTAG_PATTERNS, slots, anrede)
}

export interface AdCopy {
  id: string
  headline: Text
  primary: Text
  cta: string
}

export function adOptions(facts: Fakten, anrede: Anrede, angle: Angle, slots: Slots = slotsOf(facts)): AdCopy[] {
  return AD_PATTERNS[angle].flatMap((pattern) => {
    const headline = fill(pick(pattern.headline, anrede), slots, pattern.headline.id)
    const primary = fill(pick(pattern.primary, anrede), slots, pattern.primary.id)
    return headline && primary ? [{ id: pattern.id, headline, primary, cta: CTA_AD }] : []
  })
}

// ---------------------------------------------------------------------------
// Creatives
// ---------------------------------------------------------------------------

/** The short texts on the image. Kept apart from the ad copy: an image carries few words. */
export const CREATIVE_PATTERNS: Record<Angle, { gross: Pattern; zusatz: Pattern[] }> = {
  gehalt: {
    gross: { id: 'creative-gehalt', du: 'ab {gehalt_von}', sie: 'ab {gehalt_von}' },
    zusatz: [
      { id: 'creative-gehalt-bis', du: 'bis {gehalt_bis} brutto im Monat', sie: 'bis {gehalt_bis} brutto im Monat' },
      { id: 'creative-gehalt-brutto', du: 'brutto im Monat', sie: 'brutto im Monat' },
    ],
  },
  team: {
    gross: { id: 'creative-team', du: 'Verstärke unser Team in {ort}', sie: 'Verstärken Sie unser Team in {ort}' },
    zusatz: [
      { id: 'creative-team-wunsch', du: 'Schön wäre: {wunsch}. Kein Muss.', sie: 'Schön wäre: {wunsch}. Kein Muss.' },
      { id: 'creative-team-muss', du: 'Wichtig ist: {muss}.', sie: 'Wichtig ist: {muss}.' },
    ],
  },
  flexibel: {
    gross: { id: 'creative-flexibel', du: '{arbeitszeit}', sie: '{arbeitszeit}' },
    zusatz: [
      { id: 'creative-flexibel-schicht', du: 'Dienste: {schicht}', sie: 'Dienste: {schicht}' },
      { id: 'creative-flexibel-start', du: 'Start {beginn}', sie: 'Start {beginn}' },
    ],
  },
}

export interface CreativeContent {
  angle: Angle
  titel: Text
  ort: Text | null
  einrichtung: Text
  gross: Text
  zusatz: Text | null
  cta: string
}

/** The texts of one angle's creatives; null when the angle's facts are missing. */
export function creativeContent(facts: Fakten, anrede: Anrede, angle: Angle): CreativeContent | null {
  const slots = slotsOf(facts)
  const pattern = CREATIVE_PATTERNS[angle]
  const gross = fill(pick(pattern.gross, anrede), slots, pattern.gross.id)
  if (!gross || !slots.titel || !slots.einrichtung) return null
  const zusatz =
    pattern.zusatz.map((candidate) => fill(pick(candidate, anrede), slots, candidate.id)).find((text) => text) ?? null
  // The big salary keeps its lower case "ab".
  const big = angle === 'gehalt' ? { ...gross, text: gross.text.replace(/^Ab /, 'ab ') } : gross
  return {
    angle,
    titel: slots.titel,
    ort: slots.ort ?? null,
    einrichtung: slots.einrichtung,
    gross: big,
    zusatz,
    cta: CTA_AD,
  }
}

export function creativeId(angle: Angle, format: FormatId): string {
  return `${angle}-${format}`
}

// ---------------------------------------------------------------------------
// Landing page
// ---------------------------------------------------------------------------

export type BenefitIcon =
  'urlaub' | 'vorsorge' | 'fortbildung' | 'fahrrad' | 'geld' | 'gesundheit' | 'mobil' | 'essen' | 'plus'

const ICON_WORDS: Array<[BenefitIcon, RegExp]> = [
  ['urlaub', /urlaub|frei(e)? tage|sabbatical/i],
  ['vorsorge', /vorsorge|rente|pension/i],
  ['fortbildung', /fortbildung|weiterbildung|schulung|qualifizierung|studium/i],
  ['fahrrad', /fahrrad|e-bike|jobrad|bike/i],
  ['geld', /sonderzahlung|prämie|bonus|zuschlag|weihnachtsgeld|urlaubsgeld|gehalt|vergütung/i],
  ['gesundheit', /gesundheit|fitness|sport|massage/i],
  ['mobil', /jobticket|deutschlandticket|parkplatz|dienstwagen|auto/i],
  ['essen', /essen|kantine|verpflegung|obst|kaffee/i],
]

export function iconOf(benefit: string): BenefitIcon {
  return ICON_WORDS.find(([, words]) => words.test(benefit))?.[0] ?? 'plus'
}

export interface Question {
  id: string
  text: Text
  optionen: string[]
  hinweis: string | null
}

export interface LandingContent {
  anrede: Anrede
  einrichtung: Text | null
  hero: {
    titel: Text
    ort: Text | null
    /** "Haus Kranichwiese, Pflegeheim" */
    absender: Text | null
    zeile: Text | null
  }
  benefits: Array<{ text: Text; icon: BenefitIcon }>
  alltag: Text | null
  gehalt: { von: number | null; bis: number | null; text: Text } | null
  rahmen: Array<{ label: string; text: Text }>
  zitat: (Zitat & { keys: string[] }) | null
  fragen: Question[]
  faq: Array<{ frage: string; antwort: Text }>
  adresse: Text | null
}

const FAQ_PATTERNS: Array<{ frage: string; antwort: string }> = [
  { frage: 'Was verdiene ich?', antwort: '{gehalt} brutto im Monat.[ Dazu: {extra}.]' },
  { frage: 'Wie sind die Arbeitszeiten?', antwort: '{arbeitszeit}.[ Dienste: {schicht}.]' },
  { frage: 'Was muss ich mitbringen?', antwort: '{muss}.[ Schön wäre: {wunsch}. Ein Muss ist das nicht.]' },
  { frage: 'Wann kann ich anfangen?', antwort: '{beginn}.' },
]

function questionsOf(facts: Fakten, anrede: Anrede): Question[] {
  const du = anrede === 'du'
  const questions: Question[] = []
  const must = facts.zielgruppe_muss?.werte[0]
  if (must)
    questions.push({
      id: 'muss',
      text: { text: `${du ? 'Bringst du' : 'Bringen Sie'} das mit: ${must}?`, keys: ['zielgruppe_muss'] },
      optionen: ['Ja', 'Nein'],
      hinweis: null,
    })
  const hours = facts.stelle_arbeitszeit?.werte[0] ?? ''
  const kinds = ['Vollzeit', 'Teilzeit'].filter((kind) => hours.toLowerCase().includes(kind.toLowerCase()))
  if (kinds.length >= 2)
    questions.push({
      id: 'arbeitszeit',
      text: { text: du ? 'Wie möchtest du arbeiten?' : 'Wie möchten Sie arbeiten?', keys: ['stelle_arbeitszeit'] },
      optionen: kinds,
      hinweis: null,
    })
  const wish = facts.zielgruppe_wunsch?.werte[0]
  if (wish)
    questions.push({
      id: 'wunsch',
      text: { text: `${du ? 'Bringst du' : 'Bringen Sie'} das mit: ${wish}?`, keys: ['zielgruppe_wunsch'] },
      optionen: ['Ja', 'Nein'],
      hinweis: 'Kein Muss',
    })
  // Asked of every applicant; no fact needed, and it states nothing about the job.
  questions.push({
    id: 'start',
    text: { text: du ? 'Wann könntest du anfangen?' : 'Wann könnten Sie anfangen?', keys: [] },
    optionen: ['Sofort', 'In 1 bis 3 Monaten', 'Später'],
    hinweis: null,
  })
  return questions.slice(0, 3)
}

export function buildLanding(facts: Fakten, zitate: Zitat[], auswahl: Auswahl): LandingContent | null {
  const slots = slotsOf(facts)
  // Without a job title there is no page.
  if (!slots.titel) return null
  const { anrede } = anredeOf(facts)

  const hero = heroOptions(facts, slots)
  const alltag = alltagOptions(facts, anrede, slots)
  const art = facts.einrichtung_art?.werte[0]
  const absender = slots.einrichtung
    ? {
        text: art ? `${slots.einrichtung.text}, ${art}` : slots.einrichtung.text,
        keys: art ? ['einrichtung_name', 'einrichtung_art'] : ['einrichtung_name'],
      }
    : null

  const benefits = [
    ...(facts.benefits?.werte ?? []).map((value) => ({ value, key: 'benefits' })),
    ...(facts.gehalt_extras?.werte ?? []).map((value) => ({ value, key: 'gehalt_extras' })),
  ].map(({ value, key }) => ({ text: { text: value, keys: [key] }, icon: iconOf(value) }))

  const amounts = salaryAmounts(facts)
  const salaryText = fill('{gehalt} brutto im Monat', slots)

  const rahmen = (
    [
      ['Arbeitszeit', slots.arbeitszeit],
      ['Dienste', slots.schicht],
      ['Beginn', slots.beginn],
    ] as const
  ).flatMap(([label, value]) =>
    value
      ? [{ label, text: { text: value.text.charAt(0).toUpperCase() + value.text.slice(1), keys: value.keys } }]
      : [],
  )

  const quote = auswahl.zitat === null ? null : (zitate[auswahl.zitat] ?? null)
  const plz = facts.standort_plz?.werte[0]

  return {
    anrede,
    einrichtung: slots.einrichtung ?? null,
    hero: {
      titel: { text: withMwd(facts.stelle_titel.werte[0]), keys: ['stelle_titel'] },
      ort: slots.ort ?? null,
      absender,
      zeile: hero.find((option) => option.id === auswahl.heroZeile)?.text ?? null,
    },
    benefits,
    alltag: alltag.find((option) => option.id === auswahl.alltag)?.text ?? null,
    gehalt: salaryText ? { von: amounts.von, bis: amounts.bis, text: salaryText } : null,
    rahmen,
    zitat: quote ? { ...quote, keys: [quote.key] } : null,
    fragen: questionsOf(facts, anrede),
    faq: FAQ_PATTERNS.flatMap(({ frage, antwort }) => {
      const text = fill(antwort, slots)
      return text ? [{ frage, antwort: text }] : []
    }).slice(0, 3),
    adresse:
      slots.einrichtung && slots.ort
        ? {
            text: `${slots.einrichtung.text}, ${plz ? `${plz} ` : ''}${slots.ort.text}`,
            keys: ['einrichtung_name', ...(plz ? ['standort_plz'] : []), 'standort_ort'],
          }
        : null,
  }
}

/** The first available option of everything: what a new campaign starts with. */
export function defaultAuswahl(facts: Fakten, zitate: Zitat[]): Auswahl {
  const { anrede } = anredeOf(facts)
  const anzeigen = Object.fromEntries(
    ANGLES.map((angle) => [angle, adOptions(facts, anrede, angle)[0]?.id ?? null]),
  ) as Record<Angle, string | null>
  return {
    heroZeile: heroOptions(facts)[0]?.id ?? null,
    alltag: alltagOptions(facts, anrede)[0]?.id ?? null,
    zitat: zitate.length > 0 ? 0 : null,
    anzeigen,
    creatives: ANGLES.filter((angle) => creativeContent(facts, anrede, angle)).flatMap((angle) =>
      FORMATS.map((format) => creativeId(angle, format.id)),
    ),
  }
}

export { euro }
