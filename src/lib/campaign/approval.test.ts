import { describe, expect, it } from 'vitest'
import { approvalChecks, approve, canApprove, chosenAds, outgoingTexts, withdraw } from './approval'
import { exampleCampaign } from './example'
import { withTestApplication, type Kampagne } from './record'

const TEST = {
  am: '2026-12-10T09:40:00Z',
  name: 'Test Agentur',
  telefon: '040 000',
  email: 'test@example.org',
  antworten: {},
}

function ready(): Kampagne {
  const kampagne = withTestApplication(exampleCampaign(), TEST, 'Cockpit')
  return { ...kampagne, pruefung: { zitatFreigegeben: true } }
}

function state(kampagne: Kampagne, id: string, links: 'ok' | 'pruefe' | 'fehler' = 'ok') {
  return approvalChecks(kampagne, links).find((check) => check.id === id)?.state
}

describe('approvalChecks', () => {
  it('holds the approval back until a test application arrived and the quote is cleared', () => {
    const fresh = exampleCampaign()
    const checks = approvalChecks(fresh, 'ok')
    expect(checks.find((check) => check.id === 'test')?.state).toBe('offen')
    expect(checks.find((check) => check.id === 'zitat')?.state).toBe('offen')
    expect(canApprove(checks)).toBe(false)
    expect(canApprove(approvalChecks(ready(), 'ok'))).toBe(true)
  })

  it('passes the automatic checks on the example', () => {
    const kampagne = ready()
    for (const id of ['felder', 'mwd', 'agg', 'intern', 'auswahl', 'meta']) expect(state(kampagne, id)).toBe('ok')
    // Impressum and Datenschutz are placeholders: shown, not blocking.
    expect(state(kampagne, 'links')).toBe('warnung')
  })

  it('waits for the link test', () => {
    expect(canApprove(approvalChecks(ready(), 'pruefe'))).toBe(false)
    expect(canApprove(approvalChecks(ready(), 'fehler'))).toBe(false)
  })

  it('asks for no quote approval when no quote is on the page', () => {
    const kampagne = exampleCampaign()
    const without = { ...kampagne, auswahl: { ...kampagne.auswahl, zitat: null } }
    expect(approvalChecks(without, 'ok').some((check) => check.id === 'zitat')).toBe(false)
  })

  it('blocks a word about age in any outgoing text', () => {
    const kampagne = ready()
    const benefits = kampagne.fakten.benefits!
    const withAge = {
      ...kampagne,
      fakten: { ...kampagne.fakten, benefits: { ...benefits, werte: [...benefits.werte, 'Junges Team'] } },
    }
    expect(state(withAge, 'agg')).toBe('offen')
  })

  it('needs at least one creative', () => {
    const kampagne = ready()
    const none = { ...kampagne, auswahl: { ...kampagne.auswahl, creatives: [] } }
    expect(state(none, 'auswahl')).toBe('offen')
    expect(chosenAds(none)).toEqual([])
  })
})

describe('outgoingTexts', () => {
  it('collects page, creative and ad texts, and every title carries (m/w/d)', () => {
    const { titles, texts } = outgoingTexts(exampleCampaign())
    expect(titles.length).toBeGreaterThan(1)
    expect(titles.every((title) => title.includes('(m/w/d)'))).toBe(true)
    // The words on the salary creative and the chosen ad texts are part of it.
    expect(texts).toContain('ab 3.800 €')
    const ads = chosenAds(exampleCampaign())
    expect(ads).toHaveLength(3)
    for (const { copy } of ads) expect(texts).toContain(copy.headline.text)
  })
})

describe('approve and withdraw', () => {
  it('writes who and when into the same record', () => {
    const now = new Date('2026-12-10T10:00:00Z')
    const approved = approve(ready(), 'marketing@example.org', now)
    expect(approved.status).toBe('pausiert_angelegt')
    expect(approved.freigabe).toEqual({ von: 'marketing@example.org', am: now.toISOString() })
    // Step 3 stays in the same record, unchanged.
    expect(approved.schritt3.bestaetigt).toEqual(ready().schritt3.bestaetigt)
    expect(approved.verlauf.at(-1)?.was).toContain('pausiert angelegt')

    const back = withdraw(approved, 'marketing@example.org', now)
    expect(back.status).toBe('entwurf')
    expect(back.freigabe).toBeNull()
    expect(back.verlauf).toHaveLength(approved.verlauf.length + 1)
  })
})
