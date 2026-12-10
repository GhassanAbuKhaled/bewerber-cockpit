/**
 * The landing page app: finds the campaign record, builds the page from its
 * facts and saves a sent form as a test application in the same record.
 */
import { useEffect, useState } from 'react'
import { buildLanding } from '@/lib/campaign/content'
import type { Kampagne, Testbewerbung } from '@/lib/campaign/record'
import { updateCampaign, useCampaign } from '@/lib/campaign/store'
import { DemoBanner, LandingPage } from './landing-page'
import { SourcesProvider } from './sources'

const params = new URLSearchParams(window.location.search)
const EXAMPLE = params.has('beispiel')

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
    // The preview in the Cockpit switches "Quellen anzeigen" without reloading the page.
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return
      const data = event.data as { type?: string; an?: boolean } | null
      if (data?.type === 'quellen') setQuellen(Boolean(data.an))
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const campaign = EXAMPLE ? example : stored
  const content = campaign ? buildLanding(campaign.fakten, campaign.zitate, campaign.auswahl) : null

  useEffect(() => {
    if (!content) return
    const where = content.hero.ort ? ` in ${content.hero.ort.text}` : ''
    document.title = `${content.hero.titel.text}${where}${content.einrichtung ? ` | ${content.einrichtung.text}` : ''} (Demo)`
  }, [content])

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
    updateCampaign(campaign.id, (current) => ({
      ...current,
      testbewerbungen: [...current.testbewerbungen, application],
      verlauf: [...current.verlauf, { am: application.am, von: 'Landingpage', was: 'Testbewerbung eingegangen' }],
    }))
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
