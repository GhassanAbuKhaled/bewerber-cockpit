import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { Creative } from '@/components/campaign/creative'
import { anredeOf, creativeContent, FORMATS } from '@/lib/campaign/content'
import { ANGLES, type Angle } from '@/lib/campaign/patterns'
import type { Kampagne } from '@/lib/campaign/record'
import { useCampaign } from '@/lib/campaign/store'

/**
 * One creative at its real size and nothing else: the surface the PNG export
 * (scripts/creatives.mjs) takes its pictures of. Not a page for people.
 *
 *   #/creative/<angle>/<format>?kampagne=<id>   a campaign record in this browser
 *   #/creative/<angle>/<format>?beispiel        the example campaign
 */
export function CreativeRenderPage() {
  const { angle, format } = useParams()
  const [search] = useSearchParams()
  const example = search.has('beispiel')
  const stored = useCampaign(example ? 'kein-datensatz' : search.get('kampagne'))
  const [exampleCampaign, setExampleCampaign] = useState<Kampagne | null>(null)
  const [fontsReady, setFontsReady] = useState(false)

  useEffect(() => {
    if (example) void import('@/lib/campaign/example').then((module) => setExampleCampaign(module.exampleCampaign()))
  }, [example])

  useEffect(() => {
    void document.fonts.ready.then(() => setFontsReady(true))
  }, [])

  const campaign = example ? exampleCampaign : stored
  const shape = FORMATS.find((candidate) => candidate.id === format)
  if (!campaign || !shape || !ANGLES.includes(angle as Angle)) {
    return <p style={{ padding: 24 }}>Dieses Creative gibt es nicht.</p>
  }
  const content = creativeContent(campaign.fakten, anredeOf(campaign.fakten).anrede, angle as Angle)
  if (!content) return <p style={{ padding: 24 }}>Für dieses Creative fehlen die Daten.</p>

  return (
    <div data-ready={fontsReady ? 'ja' : 'nein'} style={{ width: shape.width, height: shape.height }}>
      <Creative content={content} format={shape} />
    </div>
  )
}
