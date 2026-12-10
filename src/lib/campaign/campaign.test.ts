import { describe, expect, it } from 'vitest'
import { EXAMPLE_ANSWER } from '@/lib/customer-data.fixture'
import { aggFindings, confidentialLeaks, missingMwd } from './checks'
import {
  adOptions,
  alltagOptions,
  buildLanding,
  creativeContent,
  CREATIVE_PATTERNS,
  defaultAuswahl,
  heroOptions,
  type LandingContent,
} from './content'
import { EXAMPLE_DECISIONS, exampleCampaign } from './example'
import { amountOf, confirmedFacts, quoteCandidates, type Fakten } from './facts'
import { metaPayload } from './meta'
import { AD_PATTERNS, ALLTAG_PATTERNS, ANGLES, fill, placeholdersOf, SLOTS, slotsOf, withMwd } from './patterns'

const CONFIDENTIAL = 'drei Fachkräfte gekündigt'

function landingTexts(content: LandingContent): string[] {
  return [
    content.hero.titel.text,
    content.hero.ort?.text,
    content.hero.absender?.text,
    content.hero.zeile?.text,
    ...content.benefits.map((benefit) => benefit.text.text),
    content.alltag?.text,
    content.gehalt?.text.text,
    ...content.rahmen.map((item) => item.text.text),
    content.zitat?.text,
    ...content.fragen.map((question) => question.text.text),
    ...content.faq.flatMap((item) => [item.frage, item.antwort.text]),
    content.adresse?.text,
  ].filter((text): text is string => typeof text === 'string')
}

describe('confirmedFacts', () => {
  it('leaves out open fields and anything said in confidence', () => {
    const facts = confirmedFacts(EXAMPLE_ANSWER, {})
    expect(facts.gehalt_von).toBeUndefined()
    expect(facts.stelle_schichtmodell).toBeUndefined()
    expect(facts.intern).toBeUndefined()
    expect(facts.stelle_titel.werte).toEqual(['Pflegefachkraft (m/w/d)'])
  })

  it('keeps the quote of a picked value and no quote for a typed one', () => {
    const facts = confirmedFacts(EXAMPLE_ANSWER, EXAMPLE_DECISIONS)
    expect(facts.gehalt_von.werte).toEqual(['3.800 €'])
    expect(facts.gehalt_von.zahl).toBe(3800)
    expect(facts.gehalt_von.belege.map((beleg) => beleg.quelle)).toEqual(['Gespräch'])
    expect(facts.stelle_schichtmodell.werte).toEqual(['Früh- und Spätdienst'])
    expect(facts.stelle_schichtmodell.belege).toEqual([])
    expect(facts.stelle_schichtmodell.geklaert?.art).toBe('eingetragen')
  })

  it('reads plain amounts only', () => {
    expect(amountOf('3.800 €')).toBe(3800)
    expect(amountOf(4200)).toBe(4200)
    expect(amountOf('3.800 Euro')).toBe(3800)
    expect(amountOf('nach Tarif')).toBeNull()
  })
})

describe('quoteCandidates', () => {
  const facts = confirmedFacts(EXAMPLE_ANSWER, EXAMPLE_DECISIONS)
  const quotes = quoteCandidates(EXAMPLE_ANSWER, facts)

  it('quotes whole turns of the customer, word for word', () => {
    expect(quotes[0]).toMatchObject({
      text: 'Bei uns startet man mit 3.800 Euro brutto im Monat.',
      sprecher: 'Maren Petersen',
      rolle: 'Pflegedienstleitung',
    })
    for (const quote of quotes) expect(EXAMPLE_ANSWER.quellen['Gespräch']).toContain(quote.text)
  })

  it('never quotes the agency or a remark made in confidence', () => {
    expect(quotes.every((quote) => quote.sprecher !== 'Jonas Weber')).toBe(true)
    expect(quotes.some((quote) => quote.text.includes('gekündigt'))).toBe(false)
  })

  it('drops the salary quote when a person picked the other value', () => {
    const other = confirmedFacts(EXAMPLE_ANSWER, {
      ...EXAMPLE_DECISIONS,
      gehalt_von: { wert: '3.600 €', art: 'gewaehlt' },
    })
    expect(quoteCandidates(EXAMPLE_ANSWER, other).some((quote) => quote.text.includes('3.800'))).toBe(false)
  })
})

describe('patterns', () => {
  const all = [
    ...ALLTAG_PATTERNS,
    ...ANGLES.flatMap((angle) => AD_PATTERNS[angle].flatMap((pattern) => [pattern.headline, pattern.primary])),
    ...ANGLES.flatMap((angle) => [CREATIVE_PATTERNS[angle].gross, ...CREATIVE_PATTERNS[angle].zusatz]),
  ].flatMap((pattern) => [pattern.du, pattern.sie])

  it('carry no facts: no numbers apart from "60 Sekunden"', () => {
    for (const pattern of all) expect(pattern.replaceAll('60 Sekunden', '')).not.toMatch(/\d/)
  })

  it('use known placeholders and closed optional parts only', () => {
    for (const pattern of all) {
      for (const name of placeholdersOf(pattern)) expect(SLOTS).toContain(name)
      expect(pattern.split('[').length).toBe(pattern.split(']').length)
    }
  })

  it('pass the AGG word list', () => {
    expect(aggFindings(all)).toEqual([])
  })

  it('fill optional parts only when their facts exist', () => {
    const slots = { titel: { text: 'Pflegefachkraft (m/w/d)', keys: ['stelle_titel'] } }
    expect(fill('{titel}[, Dienste: {schicht}]', slots)?.text).toBe('Pflegefachkraft (m/w/d)')
    expect(fill('{titel} in {ort}', slots)).toBeNull()
  })

  it('always write the job title with (m/w/d)', () => {
    expect(withMwd('Pflegefachkraft')).toBe('Pflegefachkraft (m/w/d)')
    expect(withMwd('Pflegefachkraft (w/m/d)')).toBe('Pflegefachkraft (m/w/d)')
    expect(withMwd('Pflegefachkraft (m/w/d)')).toBe('Pflegefachkraft (m/w/d)')
  })
})

describe('buildLanding', () => {
  const campaign = exampleCampaign()
  const content = buildLanding(campaign.fakten, campaign.zitate, campaign.auswahl)!

  it('fills every section of the example', () => {
    expect(content.hero.titel.text).toBe('Pflegefachkraft (m/w/d)')
    expect(content.hero.zeile?.text).toBe('Ab 3.800 € brutto im Monat')
    expect(content.benefits.map((benefit) => benefit.icon)).toEqual([
      'urlaub',
      'vorsorge',
      'fortbildung',
      'fahrrad',
      'geld',
    ])
    expect(content.gehalt).toMatchObject({ von: 3800, bis: 4200 })
    expect(content.rahmen.map((item) => item.label)).toEqual(['Arbeitszeit', 'Dienste', 'Beginn'])
    expect(content.fragen).toHaveLength(3)
    expect(content.faq).toHaveLength(3)
    expect(content.anrede).toBe('du')
  })

  it('never shows what was said in confidence', () => {
    expect(confidentialLeaks(landingTexts(content), EXAMPLE_ANSWER)).toEqual([])
    expect(landingTexts(content).join(' ')).not.toContain(CONFIDENTIAL)
  })

  it('hides a section whose facts are missing instead of inventing it', () => {
    const facts: Fakten = Object.fromEntries(
      Object.entries(campaign.fakten).filter(([key]) => !key.startsWith('gehalt') && key !== 'benefits'),
    )
    const without = buildLanding(facts, [], defaultAuswahl(facts, []))!
    expect(without.gehalt).toBeNull()
    expect(without.benefits).toEqual([])
    expect(without.zitat).toBeNull()
    expect(without.faq.map((item) => item.frage)).not.toContain('Was verdiene ich?')
    expect(heroOptions(facts).some((option) => option.id === 'gehalt')).toBe(false)
    expect(adOptions(facts, 'du', 'gehalt')).toEqual([])
    expect(creativeContent(facts, 'du', 'gehalt')).toBeNull()
  })

  it('builds no page without a job title', () => {
    const facts: Fakten = Object.fromEntries(Object.entries(campaign.fakten).filter(([key]) => key !== 'stelle_titel'))
    expect(buildLanding(facts, [], defaultAuswahl(facts, []))).toBeNull()
  })

  it('writes "Sie" texts when the customer wants "Sie"', () => {
    const facts: Fakten = {
      ...campaign.fakten,
      tonalitaet_anrede: { ...campaign.fakten.tonalitaet_anrede, werte: ['Sie'] },
    }
    const options = alltagOptions(facts, 'Sie')
    expect(options[0].text.text).toMatch(/Sie arbeiten|arbeiten Sie/)
    expect(options.every((option) => !/\bdu\b|\bdein/i.test(option.text.text))).toBe(true)
  })
})

describe('ads and creatives', () => {
  const campaign = exampleCampaign()

  it('offer three wordings per angle, all from facts, all with (m/w/d)', () => {
    for (const angle of ANGLES) {
      const options = adOptions(campaign.fakten, 'du', angle)
      expect(options).toHaveLength(3)
      for (const option of options) {
        expect(option.cta).toBe('Jetzt bewerben')
        expect(missingMwd([option.primary.text])).toEqual([])
        expect(aggFindings([option.headline.text, option.primary.text])).toEqual([])
        expect(confidentialLeaks([option.primary.text], EXAMPLE_ANSWER)).toEqual([])
      }
    }
  })

  it('build all nine creatives of the example', () => {
    expect(campaign.auswahl.creatives).toHaveLength(9)
    expect(creativeContent(campaign.fakten, 'du', 'gehalt')?.gross.text).toBe('ab 3.800 €')
  })

  it('put the slots of a text into its sources', () => {
    const slots = slotsOf(campaign.fakten)
    expect(slots.gehalt?.keys).toEqual(['gehalt_von', 'gehalt_bis'])
  })
})

describe('metaPayload', () => {
  it('creates everything paused, in the special ad category Employment', () => {
    const campaign = exampleCampaign()
    const payload = metaPayload({
      kampagne: campaign,
      titel: 'Pflegefachkraft (m/w/d)',
      ort: 'Bad Oldesloe',
      landingUrl: 'https://example.com/landingpage.html',
      ads: ANGLES.map((angle) => ({ angle, copy: adOptions(campaign.fakten, 'du', angle)[0] })),
    })
    expect(payload.campaign.special_ad_categories).toEqual(['EMPLOYMENT'])
    expect(payload.campaign.status).toBe('PAUSED')
    expect(payload.ad_set.status).toBe('PAUSED')
    expect(payload.ad_set.targeting).toMatchObject({ age_min: 18, age_max: 65 })
    expect(payload.ad_set.targeting).not.toHaveProperty('genders')
    expect(payload.ads).toHaveLength(9)
    expect(payload.ads.every((ad) => ad.status === 'PAUSED')).toBe(true)
    expect(payload.ads[0].creative.object_story_spec.link_data.call_to_action.type).toBe('APPLY_NOW')
  })
})

describe('checks', () => {
  it('find words about age, gender and origin', () => {
    expect(aggFindings(['Wir suchen ein junges Team']).map((finding) => finding.grund)).toEqual(['Alter'])
    expect(aggFindings(['Krankenschwester gesucht'])[0].grund).toBe('Geschlecht')
    expect(aggFindings(['Deutsch als Muttersprache'])[0].grund).toBe('Herkunft')
    expect(aggFindings(['Betriebliche Altersvorsorge, Altenpflege'])).toEqual([])
  })

  it('find a remark made in confidence', () => {
    expect(confidentialLeaks(['In diesem Jahr haben drei Fachkräfte gekündigt.'], EXAMPLE_ANSWER)).toHaveLength(1)
  })
})
