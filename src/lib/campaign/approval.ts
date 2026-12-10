/**
 * Step 5, the approval: what code checks before a person clicks "Freigeben",
 * which texts and creatives go out, and what the approval writes into the
 * campaign record. Nothing here sends anything.
 */
import { aggFindings, confidentialLeaks, missingMwd } from './checks'
import { adOptions, anredeOf, buildLanding, creativeContent, creativeId, FORMATS, type AdCopy } from './content'
import { META_RULES } from './meta'
import { ANGLE_LABELS, ANGLES, type Angle } from './patterns'
import type { Kampagne } from './record'

export type CheckState = 'ok' | 'warnung' | 'offen'

export interface Check {
  id: string
  label: string
  /** "offen" holds the approval back; "warnung" is shown but does not. */
  state: CheckState
  detail: string
  /** A person ticks it; code cannot know. */
  manuell?: boolean
}

/** Result of the link test in the browser: the landing page answers, or not (yet). */
export type LinkState = 'pruefe' | 'ok' | 'fehler'

const DATE = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })

export function dateText(iso: string): string {
  return DATE.format(new Date(iso)).replace(', ', ' um ')
}

/** The angles that go out: at least one creative picked, and the ad text picked for it. */
export function chosenAds(kampagne: Kampagne): Array<{ angle: Angle; copy: AdCopy }> {
  const { anrede } = anredeOf(kampagne.fakten)
  const picked = new Set(kampagne.auswahl.creatives)
  return ANGLES.flatMap((angle) => {
    if (!FORMATS.some((format) => picked.has(creativeId(angle, format.id)))) return []
    const copy = adOptions(kampagne.fakten, anrede, angle).find(
      (option) => option.id === kampagne.auswahl.anzeigen[angle],
    )
    return copy ? [{ angle, copy }] : []
  })
}

/** Every text the public would see: the landing page, the words on the creatives, the ad texts. */
export function outgoingTexts(kampagne: Kampagne): { titles: string[]; texts: string[] } {
  const { anrede } = anredeOf(kampagne.fakten)
  const page = buildLanding(kampagne.fakten, kampagne.zitate, kampagne.auswahl)
  const creatives = ANGLES.flatMap((angle) => {
    const content = creativeContent(kampagne.fakten, anrede, angle)
    return content ? [content] : []
  })
  const ads = chosenAds(kampagne)
  const pageTexts = page
    ? [
        page.hero.titel.text,
        page.hero.zeile?.text,
        page.hero.absender?.text,
        ...page.benefits.map((benefit) => benefit.text.text),
        page.alltag?.text,
        page.gehalt?.text.text,
        ...page.rahmen.map((item) => item.text.text),
        page.zitat?.text,
        ...page.fragen.map((question) => question.text.text),
        ...page.faq.flatMap((item) => [item.frage, item.antwort.text]),
      ]
    : []
  const texts = [
    ...pageTexts,
    ...creatives.flatMap((content) => [content.titel.text, content.gross.text, content.zusatz?.text]),
    ...ads.flatMap(({ copy }) => [copy.headline.text, copy.primary.text]),
  ].filter((text): text is string => typeof text === 'string' && text.length > 0)
  const titles = [...(page ? [page.hero.titel.text] : []), ...creatives.map((content) => content.titel.text)]
  return { titles, texts }
}

/** Without these there is no page and no ad, whatever the data says is optional. */
const ESSENTIAL: Record<string, string> = {
  stelle_titel: 'Stellentitel',
  einrichtung_name: 'Name der Einrichtung',
  standort_ort: 'Ort',
}

function list(values: string[]): string {
  return values.map((value) => `„${value}“`).join(', ')
}

export function approvalChecks(kampagne: Kampagne, links: LinkState): Check[] {
  const { daten, bestaetigt } = kampagne.schritt3
  const { titles, texts } = outgoingTexts(kampagne)
  const checks: Check[] = []

  // Required: every field that is not optional-and-empty, and the three a page cannot do without.
  const fields = daten.felder.filter((field) => field.gruppe !== 'Intern' && field.status !== 'leer')
  const missing = [
    ...fields.filter((field) => !kampagne.fakten[field.key]).map((field) => field.name),
    ...Object.entries(ESSENTIAL)
      .filter(([key]) => !kampagne.fakten[key] && !fields.some((field) => field.key === key))
      .map(([, name]) => name),
  ]
  checks.push({
    id: 'felder',
    label: 'Alle Pflichtfelder gefüllt',
    state: missing.length === 0 ? 'ok' : 'offen',
    detail:
      missing.length === 0
        ? `${fields.length} Felder bestätigt von ${bestaetigt.von} am ${dateText(bestaetigt.am)}.`
        : `Es fehlt: ${missing.join(', ')}.`,
  })

  const withoutMwd = missingMwd(titles)
  checks.push({
    id: 'mwd',
    label: 'Stellentitel überall mit (m/w/d)',
    state: titles.length > 0 && withoutMwd.length === 0 ? 'ok' : 'offen',
    detail: withoutMwd.length === 0 ? (titles[0] ?? 'Kein Stellentitel.') : `Ohne (m/w/d): ${list(withoutMwd)}.`,
  })

  const findings = aggFindings(texts)
  checks.push({
    id: 'agg',
    label: 'Keine Wörter zu Alter, Geschlecht oder Herkunft (AGG)',
    state: findings.length === 0 ? 'ok' : 'offen',
    detail:
      findings.length === 0
        ? `${texts.length} Texte gegen die Wortliste geprüft. Sie ersetzt keine Rechtsprüfung.`
        : findings.map((finding) => `„${finding.wort}“ (${finding.grund})`).join(', ') +
          '. Eine andere Textvariante wählen.',
  })

  const leaks = confidentialLeaks(texts, daten)
  checks.push({
    id: 'intern',
    label: 'Nichts aus der internen Notiz in den Texten',
    state: leaks.length === 0 ? 'ok' : 'offen',
    detail:
      leaks.length === 0
        ? 'Was der Kunde nur der Agentur gesagt hat, steht in keinem Text.'
        : `Gefunden: ${list(leaks)}.`,
  })

  checks.push({
    id: 'links',
    label: 'Links funktionieren',
    state: links === 'ok' ? 'warnung' : 'offen',
    detail:
      links === 'pruefe'
        ? 'Die Landingpage wird aufgerufen …'
        : links === 'fehler'
          ? 'Die Landingpage antwortet nicht.'
          : 'Landingpage erreichbar, die Buttons führen zum Formular. Impressum und Datenschutz sind Platzhalter: vor dem Start die Seiten des Kunden verlinken.',
  })

  const test = kampagne.testbewerbungen.at(-1)
  checks.push({
    id: 'test',
    label: 'Testbewerbung ist angekommen',
    state: test ? 'ok' : 'offen',
    detail: test
      ? `Am ${dateText(test.am)}${test.name ? ` von ${test.name}` : ''}, im selben Datensatz gespeichert.`
      : 'Noch keine. Das Formular der Landingpage einmal abschicken.',
  })

  const quote = kampagne.auswahl.zitat === null ? null : kampagne.zitate[kampagne.auswahl.zitat]
  if (quote)
    checks.push({
      id: 'zitat',
      label: 'Kunde hat das Zitat freigegeben',
      state: kampagne.pruefung.zitatFreigegeben ? 'ok' : 'offen',
      detail: `Ein wörtliches Zitat von ${quote.sprecher} aus dem Gespräch. Vor der Veröffentlichung fragt die Agentur nach.`,
      manuell: true,
    })

  const ads = chosenAds(kampagne)
  const pickedAngles = ANGLES.filter((angle) =>
    FORMATS.some((format) => kampagne.auswahl.creatives.includes(creativeId(angle, format.id))),
  )
  const withoutText = pickedAngles.filter((angle) => !ads.some((ad) => ad.angle === angle))
  checks.push({
    id: 'auswahl',
    label: 'Texte und Creatives ausgewählt',
    state: kampagne.auswahl.creatives.length > 0 && withoutText.length === 0 ? 'ok' : 'offen',
    detail:
      kampagne.auswahl.creatives.length === 0
        ? 'Mindestens ein Creative auswählen.'
        : withoutText.length > 0
          ? `Anzeigentext fehlt für: ${withoutText.map((angle) => ANGLE_LABELS[angle]).join(', ')}.`
          : `${kampagne.auswahl.creatives.length} Creatives, ${ads.length} Anzeigentexte.`,
  })

  const ort = kampagne.fakten.standort_ort?.werte[0]
  checks.push({
    id: 'meta',
    label: 'Meta: Kategorie „Beschäftigung“, alles pausiert',
    state: 'ok',
    detail: `Kein Targeting nach Geschlecht oder Postleitzahl, Alter ${META_RULES.age_min} bis ${META_RULES.age_max}, Umkreis ${META_RULES.radius_km} km${ort ? ` um ${ort}` : ''}.`,
  })

  return checks
}

export function canApprove(checks: Check[]): boolean {
  return checks.every((check) => check.state !== 'offen')
}

export function approve(kampagne: Kampagne, von: string, now: Date = new Date()): Kampagne {
  const am = now.toISOString()
  return {
    ...kampagne,
    status: 'pausiert_angelegt',
    freigabe: { von, am },
    verlauf: [...kampagne.verlauf, { am, von, was: 'Freigegeben, Kampagne pausiert angelegt (Demo)' }],
  }
}

/** For a second run of the demo: back to the draft, the history keeps both steps. */
export function withdraw(kampagne: Kampagne, von: string, now: Date = new Date()): Kampagne {
  return {
    ...kampagne,
    status: 'entwurf',
    freigabe: null,
    verlauf: [...kampagne.verlauf, { am: now.toISOString(), von, was: 'Freigabe zurückgenommen' }],
  }
}
