/**
 * Text variants for landing page and ads, as sentence patterns.
 *
 * A pattern holds the wording in the customer's tone and placeholders such as
 * {gehalt}. Code fills the placeholders with confirmed facts only. The
 * patterns themselves carry no facts: a test checks that they contain no
 * numbers (apart from the "60 Sekunden" of the short application form) and
 * no words about age, gender or origin.
 *
 * In the prototype the patterns were written once with AI for the tone
 * "herzlich, ehrlich, bodenständig" and stored here. In production a workflow
 * step would write new patterns per customer in the same format, and the same
 * test would check them. A person picks the final text either way.
 *
 * [ … ] marks an optional part: it is left out when one of its placeholders
 * has no value.
 */
import { amountOf, type Fakten } from './facts'

export type Anrede = 'du' | 'Sie'

export const SLOTS = [
  'titel',
  'ort',
  'einrichtung',
  'art_dativ',
  'gehalt',
  'gehalt_von',
  'gehalt_bis',
  'arbeitszeit',
  'schicht',
  'beginn',
  'benefits',
  'extra',
  'muss',
  'wunsch',
] as const
export type Slot = (typeof SLOTS)[number]

/** A filled-in text and the fields it was filled from, for "Quellen anzeigen". */
export interface Text {
  text: string
  keys: string[]
  /** The pattern it came from, if any. */
  muster?: string
}

export interface SlotValue {
  text: string
  keys: string[]
}
export type Slots = Partial<Record<Slot, SlotValue>>

/** "Pflegefachkraft" → "Pflegefachkraft (m/w/d)"; another spelling of the addition becomes (m/w/d). */
export function withMwd(title: string): string {
  const bare = title.replace(/\s*\((?:[mwdx]\s*\/\s*){2,3}[mwdx]\)\s*/gi, ' ').trim()
  return `${bare} (m/w/d)`
}

/** "a", "a und b", "a, b und c". */
export function joinList(values: string[], word = 'und'): string {
  if (values.length <= 1) return values[0] ?? ''
  return `${values.slice(0, -1).join(', ')} ${word} ${values.at(-1)}`
}

/** Facility types the patterns can put in a sentence ("in einem Pflegeheim"). Others are left out. */
const ART_DATIV: Record<string, string> = {
  pflegeheim: 'einem Pflegeheim',
  altenheim: 'einem Altenheim',
  seniorenheim: 'einem Seniorenheim',
  krankenhaus: 'einem Krankenhaus',
  klinikum: 'einem Klinikum',
  klinik: 'einer Klinik',
  'ambulante pflege': 'der ambulanten Pflege',
  pflegedienst: 'einem Pflegedienst',
}

const EURO = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 })

/** An amount as it is shown: 3800 → "3.800 €". */
export function euro(amount: number): string {
  return `${EURO.format(amount)} €`
}

/** What each placeholder stands for, from the confirmed facts. Missing facts give no value. */
export function slotsOf(facts: Fakten): Slots {
  const slots: Slots = {}
  const one = (key: string) => facts[key]?.werte[0]
  const set = (slot: Slot, text: string | undefined, keys: string[]) => {
    if (text !== undefined && text.trim() !== '') slots[slot] = { text: text.trim(), keys }
  }

  const title = one('stelle_titel')
  set('titel', title === undefined ? undefined : withMwd(title), ['stelle_titel'])
  set('ort', one('standort_ort'), ['standort_ort'])
  set('einrichtung', one('einrichtung_name'), ['einrichtung_name'])
  const art = one('einrichtung_art')
  set('art_dativ', art === undefined ? undefined : ART_DATIV[art.toLowerCase().trim()], ['einrichtung_art'])

  const from = facts.gehalt_von
  const to = facts.gehalt_bis
  const fromText = from ? (from.zahl !== null ? euro(from.zahl) : from.werte[0]) : undefined
  const toText = to ? (to.zahl !== null ? euro(to.zahl) : to.werte[0]) : undefined
  set('gehalt_von', fromText, ['gehalt_von'])
  set('gehalt_bis', toText, ['gehalt_bis'])
  if (fromText && toText) set('gehalt', `${fromText} bis ${toText}`, ['gehalt_von', 'gehalt_bis'])
  else if (fromText) set('gehalt', `ab ${fromText}`, ['gehalt_von'])
  else if (toText) set('gehalt', `bis ${toText}`, ['gehalt_bis'])

  set('arbeitszeit', one('stelle_arbeitszeit'), ['stelle_arbeitszeit'])
  set('schicht', one('stelle_schichtmodell'), ['stelle_schichtmodell'])
  set('beginn', one('stelle_beginn'), ['stelle_beginn'])
  const benefits = facts.benefits?.werte ?? []
  set('benefits', benefits.length ? joinList(benefits.slice(0, 2)) : undefined, ['benefits'])
  set('extra', facts.gehalt_extras?.werte[0], ['gehalt_extras'])
  const musts = facts.zielgruppe_muss?.werte ?? []
  set('muss', musts.length ? joinList(musts) : undefined, ['zielgruppe_muss'])
  const wishes = facts.zielgruppe_wunsch?.werte ?? []
  set('wunsch', wishes.length ? joinList(wishes, 'oder') : undefined, ['zielgruppe_wunsch'])
  return slots
}

/** The salary as a number, if the facts hold a plain amount. */
export function salaryAmounts(facts: Fakten): { von: number | null; bis: number | null } {
  const of = (key: string) => {
    const fact = facts[key]
    return fact ? (fact.zahl ?? amountOf(fact.werte[0])) : null
  }
  return { von: of('gehalt_von'), bis: of('gehalt_bis') }
}

const PLACEHOLDER = /\{([a-z_]+)\}/g

/** The placeholders a pattern uses. */
export function placeholdersOf(pattern: string): string[] {
  return [...pattern.matchAll(PLACEHOLDER)].map((match) => match[1])
}

/** Fills one part of a pattern; null when one of its placeholders has no value. */
function fillPart(part: string, slots: Slots): SlotValue | null {
  const keys: string[] = []
  let missing = false
  const text = part.replace(PLACEHOLDER, (_, name: string) => {
    const value = slots[name as Slot]
    if (!value) {
      missing = true
      return ''
    }
    keys.push(...value.keys)
    return value.text
  })
  return missing ? null : { text, keys }
}

/**
 * Fills a pattern. Returns null when a required placeholder (outside [ … ])
 * has no value: the variant is then not offered at all. Each part is filled
 * on its own, so a value is never read as a pattern.
 */
export function fill(pattern: string, slots: Slots, muster?: string, capitalize = true): Text | null {
  const keys = new Set<string>()
  let text = ''
  for (const segment of pattern.split(/(\[[^\]]*\])/)) {
    const optional = segment.startsWith('[') && segment.endsWith(']')
    const part = fillPart(optional ? segment.slice(1, -1) : segment, slots)
    if (!part) {
      if (optional) continue
      return null
    }
    part.keys.forEach((key) => keys.add(key))
    text += part.text
  }
  const tidy = text.replace(/\s{2,}/g, ' ').trim()
  return { text: capitalize ? tidy.charAt(0).toUpperCase() + tidy.slice(1) : tidy, keys: [...keys], muster }
}

/** One wording, for "du" and for "Sie". */
export interface Pattern {
  id: string
  du: string
  sie: string
}

export interface AdPattern {
  id: string
  headline: Pattern
  primary: Pattern
}

export const ANGLES = ['gehalt', 'team', 'flexibel'] as const
export type Angle = (typeof ANGLES)[number]

export const ANGLE_LABELS: Record<Angle, string> = {
  gehalt: 'Gehalt',
  team: 'Team',
  flexibel: 'Flexibilität',
}

/** "Dein Alltag bei uns": three wordings, each from different facts. The first one is the default. */
export const ALLTAG_PATTERNS: Pattern[] = [
  {
    id: 'alltag-a',
    du: 'Du arbeitest in {art_dativ} in {ort}. Mitbringen solltest du: {muss}.[ Schön wäre: {wunsch}. Ein Muss ist das nicht.]',
    sie: 'Sie arbeiten in {art_dativ} in {ort}. Mitbringen sollten Sie: {muss}.[ Schön wäre: {wunsch}. Ein Muss ist das nicht.]',
  },
  {
    id: 'alltag-b',
    du: 'Bei {einrichtung} in {ort} arbeitest du als {titel}.[ Deine Dienste: {schicht}.][ Deine Arbeitszeit: {arbeitszeit}.][ Los geht es {beginn}.]',
    sie: 'Bei {einrichtung} in {ort} arbeiten Sie als {titel}.[ Ihre Dienste: {schicht}.][ Ihre Arbeitszeit: {arbeitszeit}.][ Los geht es {beginn}.]',
  },
  {
    id: 'alltag-c',
    du: 'Kurz und ehrlich: {arbeitszeit}.[ Dienste: {schicht}.][ Start: {beginn}.][ Dazu gibt es {benefits}.]',
    sie: 'Kurz und ehrlich: {arbeitszeit}.[ Dienste: {schicht}.][ Start: {beginn}.][ Dazu gibt es {benefits}.]',
  },
]

/** Ad copy: three angles, three wordings each. The CTA is always "Jetzt bewerben". */
export const AD_PATTERNS: Record<Angle, AdPattern[]> = {
  gehalt: [
    {
      id: 'gehalt-a',
      headline: { id: 'gehalt-a-h', du: '{titel}: {gehalt} brutto', sie: '{titel}: {gehalt} brutto' },
      primary: {
        id: 'gehalt-a-p',
        du: 'Klare Zahlen statt Floskeln: Bei {einrichtung} in {ort} verdienst du als {titel} {gehalt} brutto im Monat.[ Dazu: {extra}.] Bewirb dich in 60 Sekunden, ohne Lebenslauf.',
        sie: 'Klare Zahlen statt Floskeln: Bei {einrichtung} in {ort} verdienen Sie als {titel} {gehalt} brutto im Monat.[ Dazu: {extra}.] Bewerben Sie sich in 60 Sekunden, ohne Lebenslauf.',
      },
    },
    {
      id: 'gehalt-b',
      headline: { id: 'gehalt-b-h', du: '{gehalt} im Monat in {ort}', sie: '{gehalt} im Monat in {ort}' },
      primary: {
        id: 'gehalt-b-p',
        du: 'Du willst wissen, woran du bist? Bei {einrichtung} bekommst du als {titel} {gehalt} brutto im Monat.[ Dazu: {extra}.] Ein paar Fragen, kein Lebenslauf: in 60 Sekunden beworben.',
        sie: 'Sie wollen wissen, woran Sie sind? Bei {einrichtung} bekommen Sie als {titel} {gehalt} brutto im Monat.[ Dazu: {extra}.] Ein paar Fragen, kein Lebenslauf: in 60 Sekunden beworben.',
      },
    },
    {
      id: 'gehalt-c',
      headline: { id: 'gehalt-c-h', du: 'Ab {gehalt_von} brutto: {titel}', sie: 'Ab {gehalt_von} brutto: {titel}' },
      primary: {
        id: 'gehalt-c-p',
        du: 'Bei uns startest du mit {gehalt_von} brutto im Monat.[ Bis {gehalt_bis} sind drin.] {titel} in {ort}, bei {einrichtung}. Jetzt in 60 Sekunden bewerben.',
        sie: 'Bei uns starten Sie mit {gehalt_von} brutto im Monat.[ Bis {gehalt_bis} sind drin.] {titel} in {ort}, bei {einrichtung}. Jetzt in 60 Sekunden bewerben.',
      },
    },
  ],
  team: [
    {
      id: 'team-a',
      headline: {
        id: 'team-a-h',
        du: 'Verstärke {einrichtung} in {ort}',
        sie: 'Verstärken Sie {einrichtung} in {ort}',
      },
      primary: {
        id: 'team-a-p',
        du: '{einrichtung} sucht dich als {titel}. Mitbringen solltest du: {muss}.[ Schön wäre: {wunsch}. Ein Muss ist das nicht.] Bewirb dich in 60 Sekunden, ohne Lebenslauf.',
        sie: '{einrichtung} sucht Sie als {titel}. Mitbringen sollten Sie: {muss}.[ Schön wäre: {wunsch}. Ein Muss ist das nicht.] Bewerben Sie sich in 60 Sekunden, ohne Lebenslauf.',
      },
    },
    {
      id: 'team-b',
      headline: { id: 'team-b-h', du: '{titel} bei {einrichtung}', sie: '{titel} bei {einrichtung}' },
      primary: {
        id: 'team-b-p',
        du: 'Wir suchen Verstärkung für unser Team in {ort}: {titel}.[ Schön wäre: {wunsch}. Kein Muss.][ Dazu gibt es {benefits}.] In 60 Sekunden beworben, ohne Lebenslauf.',
        sie: 'Wir suchen Verstärkung für unser Team in {ort}: {titel}.[ Schön wäre: {wunsch}. Kein Muss.][ Dazu gibt es {benefits}.] In 60 Sekunden beworben, ohne Lebenslauf.',
      },
    },
    {
      id: 'team-c',
      headline: { id: 'team-c-h', du: 'Dein Platz bei {einrichtung}', sie: 'Ihr Platz bei {einrichtung}' },
      primary: {
        id: 'team-c-p',
        du: '{einrichtung} in {ort} sucht Verstärkung als {titel}. Wichtig ist: {muss}.[ Wenn du {wunsch} mitbringst, umso schöner.] Bewirb dich in 60 Sekunden.',
        sie: '{einrichtung} in {ort} sucht Verstärkung als {titel}. Wichtig ist: {muss}.[ Wenn Sie {wunsch} mitbringen, umso schöner.] Bewerben Sie sich in 60 Sekunden.',
      },
    },
  ],
  flexibel: [
    {
      id: 'flexibel-a',
      headline: { id: 'flexibel-a-h', du: '{titel}: {arbeitszeit}', sie: '{titel}: {arbeitszeit}' },
      primary: {
        id: 'flexibel-a-p',
        du: 'Du suchst Arbeit, die zu deinem Leben passt? Als {titel} bei {einrichtung} arbeitest du {arbeitszeit}.[ Deine Dienste: {schicht}.] Bewirb dich in 60 Sekunden, ohne Lebenslauf.',
        sie: 'Sie suchen Arbeit, die zu Ihrem Leben passt? Als {titel} bei {einrichtung} arbeiten Sie {arbeitszeit}.[ Ihre Dienste: {schicht}.] Bewerben Sie sich in 60 Sekunden, ohne Lebenslauf.',
      },
    },
    {
      id: 'flexibel-b',
      headline: { id: 'flexibel-b-h', du: '{schicht}: {titel} in {ort}', sie: '{schicht}: {titel} in {ort}' },
      primary: {
        id: 'flexibel-b-p',
        du: '{titel} bei {einrichtung} in {ort}: {arbeitszeit}.[ Dienste: {schicht}.][ Start {beginn}.] Ein paar Fragen, kein Lebenslauf: in 60 Sekunden beworben.',
        sie: '{titel} bei {einrichtung} in {ort}: {arbeitszeit}.[ Dienste: {schicht}.][ Start {beginn}.] Ein paar Fragen, kein Lebenslauf: in 60 Sekunden beworben.',
      },
    },
    {
      id: 'flexibel-c',
      headline: { id: 'flexibel-c-h', du: 'Start {beginn} in {ort}', sie: 'Start {beginn} in {ort}' },
      primary: {
        id: 'flexibel-c-p',
        du: 'Du kannst {beginn} starten? {einrichtung} sucht dich als {titel}: {arbeitszeit}.[ Dienste: {schicht}.] Bewirb dich jetzt in 60 Sekunden.',
        sie: 'Sie können {beginn} starten? {einrichtung} sucht Sie als {titel}: {arbeitszeit}.[ Dienste: {schicht}.] Bewerben Sie sich jetzt in 60 Sekunden.',
      },
    },
  ],
}

/** The words of the page itself that change with "du" or "Sie". */
export const PAGE_WORDS: Record<Anrede, { alltag: string; benefits: string; formIntro: string; danke: string }> = {
  du: {
    alltag: 'Dein Alltag bei uns',
    benefits: 'Das bekommst du bei uns',
    formIntro: 'Ohne Lebenslauf: deine Kontaktdaten und drei kurze Fragen.',
    danke: 'Danke für deine Bewerbung!',
  },
  Sie: {
    alltag: 'Ihr Alltag bei uns',
    benefits: 'Das bekommen Sie bei uns',
    formIntro: 'Ohne Lebenslauf: Ihre Kontaktdaten und drei kurze Fragen.',
    danke: 'Danke für Ihre Bewerbung!',
  },
}

export function pick(pattern: Pattern, anrede: Anrede): string {
  return anrede === 'du' ? pattern.du : pattern.sie
}
