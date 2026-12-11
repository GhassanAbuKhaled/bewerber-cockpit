import type { CustomerData, Entry, Field } from '@shared/customer-data.ts'
import { customerDataSchema } from '@shared/customer-data.ts'
import { describe, expect, it } from 'vitest'
import {
  buildPreview,
  customerMessage,
  fieldLabel,
  joinedValue,
  locateQuotes,
  OPEN,
  reviewOf,
  splitByPassages,
  splitOpen,
  type Decisions,
} from './customer-data'
import { EXAMPLE_ANSWER } from './customer-data.fixture'

/** A copy of the recorded example that a test may change. */
function example(change: (data: CustomerData) => void = () => {}): CustomerData {
  const copy = structuredClone(EXAMPLE_ANSWER)
  change(copy)
  return copy
}

function fieldOf(data: CustomerData, key: string): Field {
  const found = data.felder.find((field) => field.key === key)
  if (!found) throw new Error(`field "${key}" is missing in the example`)
  return found
}

/** Turns a proven field into one whose quote is not in the text. */
function breakQuote(data: CustomerData, key: string, index = 0) {
  const field = fieldOf(data, key)
  field.angaben[index].zitat = 'Das hat niemand gesagt.'
  field.angaben[index].zitat_gefunden = false
  field.status = 'zitat_fehlt'
  field.markiert = true
}

const BOTH_CLEARED: Decisions = {
  gehalt_von: { wert: '3.800 €', art: 'gewaehlt' },
  stelle_schichtmodell: { wert: 'Früh- und Spätdienst', art: 'eingetragen' },
}

describe('the recorded example', () => {
  it('has the shape the Edge Function lets through', () => {
    expect(customerDataSchema.safeParse(EXAMPLE_ANSWER).success).toBe(true)
  })
})

describe('what a person sees first', () => {
  it('counts the open points', () => {
    const review = reviewOf(EXAMPLE_ANSWER)
    expect(review.openCount).toBe(2)
    expect(review.ready).toBe(false)
  })

  it('is ready when nothing is marked', () => {
    const data = example((copy) => {
      for (const field of copy.felder) {
        field.markiert = false
        if (field.status !== 'belegt') field.status = 'leer'
      }
    })
    expect(reviewOf(data)).toMatchObject({ openCount: 0, ready: true, cards: [], questions: [] })
  })

  it('has one entry per public field for the bar, in the order of the workflow', () => {
    const review = reviewOf(EXAMPLE_ANSWER)
    expect(review.fields).toHaveLength(16)
    expect(review.fields.map((field) => field.key)).toEqual(
      EXAMPLE_ANSWER.felder.filter((field) => field.gruppe !== 'Intern').map((field) => field.key),
    )
  })

  it('counts the statuses for the legend and leaves out those that do not occur', () => {
    expect(reviewOf(EXAMPLE_ANSWER).counts).toEqual([
      { status: 'belegt', count: 14 },
      { status: 'widerspruch', count: 1 },
      { status: 'fehlt', count: 1 },
    ])
  })

  it('says how many quotes were found, the confidential one included', () => {
    expect(reviewOf(EXAMPLE_ANSWER).quotes).toEqual({ found: 21, total: 21 })
    const data = example((copy) => breakQuote(copy, 'standort_ort'))
    expect(reviewOf(data).quotes).toEqual({ found: 20, total: 21 })
  })

  it('names a field by group and name, and only once when both are the same', () => {
    expect(fieldLabel({ gruppe: 'Gehalt', name: 'von' })).toBe('Gehalt: von')
    expect(fieldLabel({ gruppe: 'Benefits', name: 'Benefits' })).toBe('Benefits')
  })
})

describe('open points', () => {
  it('puts the contradiction first, then a quote that is not in the text, then the gap', () => {
    const data = example((copy) => breakQuote(copy, 'standort_ort'))
    expect(reviewOf(data).cards.map((field) => [field.label, field.status])).toEqual([
      ['Gehalt: von', 'widerspruch'],
      ['Standort: Ort', 'zitat_fehlt'],
      ['Stelle: Schichtmodell', 'fehlt'],
    ])
  })

  it('keeps both values of the contradiction, each with its source and quote', () => {
    const [contradiction] = reviewOf(EXAMPLE_ANSWER).cards
    expect(contradiction.angaben.map((entry) => [entry.anzeige, entry.quelle])).toEqual([
      ['3.600 €', 'Fragebogen'],
      ['3.800 €', 'Gespräch'],
    ])
    for (const entry of contradiction.angaben) expect(entry.zitat_gefunden).toBe(true)
  })

  it('asks the customer in the order of the cards', () => {
    expect(reviewOf(EXAMPLE_ANSWER).questions.map((point) => point.feld)).toEqual([
      'Gehalt: von',
      'Stelle: Schichtmodell',
    ])
  })

  it('does not ask the customer about a quote that is not in the text', () => {
    const data = example((copy) => breakQuote(copy, 'standort_ort'))
    const review = reviewOf(data)
    expect(review.openCount).toBe(3)
    expect(review.questions.map((point) => point.feld)).not.toContain('Standort: Ort')
  })
})

describe('a person clears an open point', () => {
  it('takes the chosen value and no longer counts the field as open', () => {
    const review = reviewOf(EXAMPLE_ANSWER, { gehalt_von: BOTH_CLEARED.gehalt_von })
    const salary = review.fields.find((field) => field.key === 'gehalt_von')
    expect(salary).toMatchObject({ offen: false, anzeigeStatus: 'geklaert', status: 'widerspruch' })
    expect(salary?.entscheidung).toEqual({ wert: '3.800 €', art: 'gewaehlt' })
    expect(review.openCount).toBe(1)
    expect(review.ready).toBe(false)
  })

  it('keeps both original values of the contradiction, so the decision can be checked', () => {
    const review = reviewOf(EXAMPLE_ANSWER, BOTH_CLEARED)
    expect(review.cards[0].angaben.map((entry) => entry.anzeige)).toEqual(['3.600 €', '3.800 €'])
  })

  it('is ready once every open point is cleared', () => {
    const review = reviewOf(EXAMPLE_ANSWER, BOTH_CLEARED)
    expect(review).toMatchObject({ openCount: 0, ready: true })
    expect(review.counts).toEqual([
      { status: 'belegt', count: 14 },
      { status: 'geklaert', count: 2 },
    ])
  })

  it('still shows the cleared points, in the same order', () => {
    expect(reviewOf(EXAMPLE_ANSWER, BOTH_CLEARED).cards.map((field) => field.key)).toEqual([
      'gehalt_von',
      'stelle_schichtmodell',
    ])
  })

  it('asks the customer only what is still open', () => {
    const review = reviewOf(EXAMPLE_ANSWER, { gehalt_von: BOTH_CLEARED.gehalt_von })
    expect(review.questions.map((point) => point.feld)).toEqual(['Stelle: Schichtmodell'])
    expect(reviewOf(EXAMPLE_ANSWER, BOTH_CLEARED).questions).toEqual([])
  })

  it('ignores a decision for a field the workflow did not mark', () => {
    const review = reviewOf(EXAMPLE_ANSWER, { standort_ort: { wert: 'Hamburg', art: 'eingetragen' } })
    const place = review.fields.find((field) => field.key === 'standort_ort')
    expect(place).toMatchObject({ entscheidung: null, anzeigeStatus: 'belegt' })
    expect(buildPreview(review.fields).ort).toBe('Bad Oldesloe')
  })

  it('confirms an entry whose quote was not found with the values as they are', () => {
    const data = example((copy) => breakQuote(copy, 'benefits', 3))
    expect(joinedValue(fieldOf(data, 'benefits'))).toBe(
      '30 Tage Urlaub, betriebliche Altersvorsorge, bezahlte Fortbildungen, Fahrrad-Leasing',
    )
  })
})

describe('message to the customer', () => {
  const transcript = EXAMPLE_ANSWER.quellen.Gespräch
  const message = customerMessage(reviewOf(EXAMPLE_ANSWER).questions, transcript)

  it('greets the customer and signs with the agency, both by name from the transcript', () => {
    expect(message.startsWith('Guten Tag Maren Petersen,\n')).toBe(true)
    expect(message.endsWith('\n\nViele Grüße\nJonas Weber')).toBe(true)
  })

  it('lists every open question under a topic in the customer’s words', () => {
    expect(message).toContain('haben wir noch zwei kurze Fragen:')
    expect(message).toContain(
      '1. Einstiegsgehalt: Im Fragebogen haben Sie 3.600 € angegeben, im Gespräch 3.800 €. Mit welchem Betrag dürfen wir werben?',
    )
    expect(message).toMatch(/\n2\. Schichtmodell: Welches Schichtmodell .*\?\n/)
    expect(message).not.toMatch(/Gehalt: von|Stelle: /)
  })

  it('says "eine kurze Frage" when one is left', () => {
    const { questions } = reviewOf(EXAMPLE_ANSWER, { gehalt_von: BOTH_CLEARED.gehalt_von })
    expect(customerMessage(questions, transcript)).toContain('haben wir noch eine kurze Frage:')
  })

  it('stays polite without a list of participants', () => {
    const plain = customerMessage(reviewOf(EXAMPLE_ANSWER).questions, 'Anna: Hallo.')
    expect(plain.startsWith('Guten Tag,\n')).toBe(true)
    expect(plain.endsWith('\n\nViele Grüße')).toBe(true)
  })

  it('falls back to the workflow’s question when a contradiction is not one value per source', () => {
    const [salary] = reviewOf(EXAMPLE_ANSWER).questions
    const odd = { ...salary, field: { ...salary.field, angaben: salary.field.angaben.slice(0, 1) } }
    expect(customerMessage([odd], transcript)).toContain(`1. Einstiegsgehalt: ${salary.frage}`)
  })

  it('never mentions the confidential remark', () => {
    expect(message).not.toMatch(/gekündigt|Unter uns/)
  })
})

describe('confidential remarks', () => {
  it('are kept apart from the public fields', () => {
    const review = reviewOf(EXAMPLE_ANSWER)
    expect(review.intern.map((entry) => entry.anzeige)).toEqual(['In diesem Jahr haben drei Fachkräfte gekündigt.'])
    expect(JSON.stringify(review.fields)).not.toContain('gekündigt')
  })

  it('never reach the text template, whatever a person decides', () => {
    for (const decisions of [{}, BOTH_CLEARED]) {
      const preview = buildPreview(reviewOf(EXAMPLE_ANSWER, decisions).fields)
      expect(JSON.stringify(preview)).not.toMatch(/gekündigt|Unter uns/)
    }
  })
})

describe('proof in the original texts', () => {
  const proof = locateQuotes(EXAMPLE_ANSWER)
  const entries = EXAMPLE_ANSWER.felder.flatMap((field) => field.angaben)

  it('finds the place of every quote that the workflow found', () => {
    for (const entry of entries) {
      const passage = proof.passageOf(entry)
      expect(passage, entry.zitat).not.toBeNull()
      const marked = EXAMPLE_ANSWER.quellen[entry.quelle].slice(passage?.from, passage?.to)
      expect(marked).toContain(entry.zitat)
    }
  })

  it('marks a place once when several entries quote it', () => {
    const benefits = fieldOf(EXAMPLE_ANSWER, 'benefits').angaben.filter((entry) => entry.quelle === 'Fragebogen')
    expect(benefits).toHaveLength(3)
    expect(new Set(benefits.map((entry) => proof.passageOf(entry)?.id)).size).toBe(1)
    const salary = [fieldOf(EXAMPLE_ANSWER, 'gehalt_von').angaben[0], fieldOf(EXAMPLE_ANSWER, 'gehalt_bis').angaben[0]]
    expect(proof.passageOf(salary[0])).toBe(proof.passageOf(salary[1]))
  })

  it('gives every passage its own id and keeps them in the order of the text, without overlap', () => {
    const all = [...proof.passages.Fragebogen, ...proof.passages.Gespräch]
    expect(new Set(all.map((passage) => passage.id)).size).toBe(all.length)
    for (const passages of Object.values(proof.passages)) {
      for (let index = 1; index < passages.length; index++) {
        expect(passages[index].from).toBeGreaterThanOrEqual(passages[index - 1].to)
      }
    }
  })

  it('merges quotes that overlap into one passage', () => {
    const data = example((copy) => {
      const place = fieldOf(copy, 'standort_ort').angaben[0]
      const code = fieldOf(copy, 'standort_plz').angaben[0]
      place.zitat = '23843 Bad Oldesloe'
      code.zitat = 'PLZ und Ort: 23843'
    })
    const merged = locateQuotes(data)
    const place = merged.passageOf(fieldOf(data, 'standort_ort').angaben[0])
    expect(place).toBe(merged.passageOf(fieldOf(data, 'standort_plz').angaben[0]))
    expect(data.quellen.Fragebogen.slice(place?.from, place?.to)).toBe('PLZ und Ort: 23843 Bad Oldesloe')
  })

  it('finds the place whatever the capitalisation and spacing of the quote', () => {
    const data = example((copy) => {
      fieldOf(copy, 'einrichtung_name').angaben[0].zitat = 'name der   EINRICHTUNG:\nhaus kranichwiese'
    })
    const passage = locateQuotes(data).passageOf(fieldOf(data, 'einrichtung_name').angaben[0])
    expect(data.quellen.Fragebogen.slice(passage?.from, passage?.to)).toBe('Name der Einrichtung: Haus Kranichwiese')
  })

  it('looks for a quote only in the source it names', () => {
    const data = example((copy) => {
      fieldOf(copy, 'einrichtung_name').angaben[0].quelle = 'Gespräch'
    })
    expect(locateQuotes(data).passageOf(fieldOf(data, 'einrichtung_name').angaben[0])).toBeNull()
  })

  it('gives a quote that is not in the text no place', () => {
    const data = example((copy) => breakQuote(copy, 'standort_ort'))
    expect(locateQuotes(data).passageOf(fieldOf(data, 'standort_ort').angaben[0])).toBeNull()
  })

  it('treats a quote with signs of a pattern as plain text', () => {
    const data = example((copy) => {
      copy.quellen.Fragebogen += '\nBonus: 500 € (einmalig) + 2 Tage [frei]'
      const extras = fieldOf(copy, 'gehalt_extras').angaben[0]
      extras.zitat = 'Bonus: 500 € (einmalig) + 2 Tage [frei]'
    })
    const passage = locateQuotes(data).passageOf(fieldOf(data, 'gehalt_extras').angaben[0])
    expect(data.quellen.Fragebogen.slice(passage?.from, passage?.to)).toBe('Bonus: 500 € (einmalig) + 2 Tage [frei]')
  })

  it('marks the confidential remark differently, and nothing else', () => {
    const confidential = proof.passages.Gespräch.filter((passage) => passage.vertraulich)
    expect(confidential).toHaveLength(1)
    const [remark] = confidential
    expect(EXAMPLE_ANSWER.quellen.Gespräch.slice(remark.from, remark.to)).toContain('Unter uns:')
    expect(proof.passages.Fragebogen.some((passage) => passage.vertraulich)).toBe(false)
  })

  it('leaves the gap unmarked in the questionnaire', () => {
    const text = EXAMPLE_ANSWER.quellen.Fragebogen
    const gap = text.indexOf('Schichtmodell:')
    expect(gap).toBeGreaterThan(-1)
    expect(proof.passages.Fragebogen.some((passage) => passage.from <= gap && gap < passage.to)).toBe(false)
  })

  it('cuts a text into parts that together are the whole text again', () => {
    for (const source of ['Fragebogen', 'Gespräch'] as const) {
      const parts = splitByPassages(EXAMPLE_ANSWER.quellen[source], proof.passages[source])
      expect(parts.map((part) => part.text).join('')).toBe(EXAMPLE_ANSWER.quellen[source])
      expect(parts.filter((part) => part.passage !== null)).toHaveLength(proof.passages[source].length)
    }
  })

  it('finds the same entry again by identity, not by its text', () => {
    const twin: Entry = { ...entries[0] }
    expect(proof.passageOf(twin)).toBeNull()
  })
})

describe('"Daraus entsteht"', () => {
  const previewOf = (data: CustomerData, decisions: Decisions = {}) => buildPreview(reviewOf(data, decisions).fields)

  it('fills a fixed template with the values that passed the checks', () => {
    const preview = previewOf(EXAMPLE_ANSWER, BOTH_CLEARED)
    expect(preview.ueberschrift).toBe('Pflegefachkraft (m/w/d) in Bad Oldesloe, ab 3.800 € im Monat')
    expect(preview.anzeigentext).toBe(
      'Haus Kranichwiese in Bad Oldesloe sucht dich als Pflegefachkraft (m/w/d). Gehalt: ab 3.800 € brutto im Monat. Schichtmodell: Früh- und Spätdienst. Vorteile: 30 Tage Urlaub, betriebliche Altersvorsorge, bezahlte Fortbildungen, Fahrrad-Leasing.',
    )
    expect(preview).toMatchObject({ absender: 'Haus Kranichwiese', ort: 'Bad Oldesloe' })
  })

  it('leaves a field open as long as it is marked', () => {
    const preview = previewOf(EXAMPLE_ANSWER)
    expect(preview.ueberschrift).toBe(`Pflegefachkraft (m/w/d) in Bad Oldesloe, ab ${OPEN} im Monat`)
    expect(preview.anzeigentext).toContain(`Gehalt: ab ${OPEN} brutto`)
    expect(preview.anzeigentext).toContain(`Schichtmodell: ${OPEN}.`)
  })

  it('never picks one of two contradicting values by itself', () => {
    expect(JSON.stringify(previewOf(EXAMPLE_ANSWER))).not.toMatch(/3\.600|3\.800/)
  })

  it('uses the value a person chose, and only that one', () => {
    const preview = previewOf(EXAMPLE_ANSWER, { gehalt_von: { wert: '3.600 €', art: 'gewaehlt' } })
    expect(preview.ueberschrift).toContain('ab 3.600 € im Monat')
    expect(JSON.stringify(preview)).not.toContain('3.800')
    expect(preview.anzeigentext).toContain(`Schichtmodell: ${OPEN}.`)
  })

  it('uses the benefit that only came up in the call', () => {
    expect(previewOf(EXAMPLE_ANSWER).anzeigentext).toContain('Fahrrad-Leasing')
  })

  it('leaves a whole list open when one of its entries is marked', () => {
    const data = example((copy) => breakQuote(copy, 'benefits', 3))
    expect(previewOf(data).anzeigentext).toContain(`Vorteile: ${OPEN}.`)
    expect(previewOf(data).anzeigentext).not.toContain('30 Tage Urlaub')
  })

  it('addresses the reader with "Sie" when the customer wants that', () => {
    const data = example((copy) => {
      const address = fieldOf(copy, 'tonalitaet_anrede').angaben[0]
      address.wert = 'Sie'
      address.anzeige = 'Sie'
    })
    expect(previewOf(data).anzeigentext).toContain('sucht Sie als')
  })

  it('leaves the form of address open when it is not known', () => {
    const data = example((copy) => {
      const address = fieldOf(copy, 'tonalitaet_anrede')
      address.angaben = []
      address.status = 'fehlt'
      address.markiert = true
    })
    expect(previewOf(data).anzeigentext).toContain(`sucht ${OPEN} als`)
  })

  it('cuts the text at every open place, so the page can highlight it', () => {
    expect(splitOpen(`ab ${OPEN} im Monat`)).toEqual([
      { text: 'ab ', open: false },
      { text: 'noch offen', open: true },
      { text: ' im Monat', open: false },
    ])
    expect(splitOpen(OPEN)).toEqual([{ text: 'noch offen', open: true }])
    expect(splitOpen('Bad Oldesloe')).toEqual([{ text: 'Bad Oldesloe', open: false }])
  })
})
