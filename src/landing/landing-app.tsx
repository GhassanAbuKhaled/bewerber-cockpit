/**
 * The landing page app: finds the campaign record, builds the page from its
 * facts and saves a sent form as a test application in the same record.
 */
import { useEffect, useRef, useState } from 'react'
import { buildLanding } from '@/lib/campaign/content'
import { withTestApplication, type Kampagne, type Testbewerbung } from '@/lib/campaign/record'
import { updateCampaign, useCampaign } from '@/lib/campaign/store'
import { DemoBanner, LandingPage } from './landing-page'
import { SourcesProvider } from './sources'

const params = new URLSearchParams(window.location.search)
const EXAMPLE = params.has('beispiel')

/** Inside the Cockpit's preview frame. A page in its own tab never scrolls by itself. */
const IN_PREVIEW = window.self !== window.top

/** The parts the Cockpit picks a text for, and where each stands on the page; null is the top. */
const SECTION_OF = { heroZeile: null, alltag: 'alltag', zitat: 'zitat' } as const
type Part = keyof typeof SECTION_OF
const PARTS = Object.keys(SECTION_OF) as Part[]

/** Distance from the top of the page, without the shift of a section that has not risen in yet. */
function pageTop(element: HTMLElement) {
  let top = 0
  for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null)
    top += node.offsetTop
  return top
}

/**
 * Scrolls the page to a part. scrollTo, not scrollIntoView: that would also move
 * the Cockpit page around the frame. Smooth or not comes from landing.css.
 */
function show(part: Part) {
  const id = SECTION_OF[part]
  const section = id ? document.getElementById(id) : null
  // "Kein Zitat": the section is gone, so the page stays where it is.
  if (id && !section) return
  window.scrollTo({ top: section ? pageTop(section) - 24 : 0 })
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-himmel">
      <DemoBanner />
      <main className="mx-auto max-w-xl px-6 py-24">
        <h1 className="display text-4xl">{title}</h1>
        <p className="mt-4 text-lg leading-relaxed text-moor/85">{children}</p>
      </main>
    </div>
  )
}

export function LandingApp() {
  const stored = useCampaign(EXAMPLE ? 'kein-datensatz' : params.get('kampagne'))
  const [example, setExample] = useState<Kampagne | null>(null)
  const [quellen, setQuellen] = useState(params.get('quellen') === '1')

  useEffect(() => {
    // The example data is loaded only when it is asked for.
    if (EXAMPLE) void import('@/lib/campaign/example').then((module) => setExample(module.exampleCampaign()))
  }, [])

  useEffect(() => {
    // The preview in the Cockpit switches "Quellen anzeigen" without reloading the page,
    // and shows the part whose tab is open.
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return
      const data = event.data as { type?: string; an?: boolean; teil?: string } | null
      if (data?.type === 'quellen') setQuellen(Boolean(data.an))
      const part = PARTS.find((name) => name === data?.teil)
      if (data?.type === 'zeigen' && IN_PREVIEW && part) show(part)
    }
    window.addEventListener('message', onMessage)
    // The page is on screen now: the Cockpit sends what it wants shown.
    if (IN_PREVIEW) window.parent.postMessage({ type: 'bereit' }, window.location.origin)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const campaign = EXAMPLE ? example : stored
  const content = campaign ? buildLanding(campaign.fakten, campaign.zitate, campaign.auswahl) : null

  useEffect(() => {
    if (!content) return
    const where = content.hero.ort ? ` in ${content.hero.ort.text}` : ''
    document.title = `${content.hero.titel.text}${where}${content.einrichtung ? ` | ${content.einrichtung.text}` : ''} (Demo)`
  }, [content])

  // A text picked in the Cockpit: the preview scrolls to where it stands. This runs
  // after the new text is on the page, so the position already fits its length.
  const auswahl = campaign?.auswahl
  const before = useRef(auswahl)
  useEffect(() => {
    const previous = before.current
    before.current = auswahl
    if (!IN_PREVIEW || !previous || !auswahl) return
    const pick = PARTS.find((key) => previous[key] !== auswahl[key])
    if (pick) show(pick)
  }, [auswahl])

  if (EXAMPLE && !example) return null
  if (!campaign)
    return (
      <Message title="Keine Kampagne gefunden">
        In diesem Browser gibt es diese Kampagne nicht. Sie entsteht im Cockpit unter „Onboarding“ mit „Landingpage
        &amp; Creatives erzeugen“.
      </Message>
    )
  if (!content)
    return (
      <Message title="Noch keine Seite">
        In den bestätigten Kundendaten fehlt der Titel der Stelle. Ohne ihn entsteht keine Landingpage.
      </Message>
    )

  function apply(application: Testbewerbung) {
    if (!campaign || EXAMPLE) return
    updateCampaign(campaign.id, (current) => withTestApplication(current, application, 'Landingpage'))
  }

  return (
    <SourcesProvider on={quellen} fakten={campaign.fakten}>
      <LandingPage
        content={content}
        onApply={apply}
        savedNote={
          EXAMPLE
            ? 'Demo: Beispielseite, die Bewerbung wird nirgends gespeichert.'
            : 'Demo: Die Bewerbung steht jetzt als Testbewerbung im Kampagnen-Datensatz dieses Browsers. Verschickt wird nichts.'
        }
      />
    </SourcesProvider>
  )
}
