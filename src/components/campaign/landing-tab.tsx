import { cn } from 'cn'
import { ExternalLinkIcon, MonitorIcon, SmartphoneIcon } from 'lucide-react'
import { Tabs } from 'radix-ui'
import { useEffect, useRef, useState } from 'react'
import { PhoneFrame } from '@/components/phone-frame'
import { alltagOptions, anredeOf, heroOptions } from '@/lib/campaign/content'
import { landingUrl } from '@/lib/campaign/links'
import type { Kampagne } from '@/lib/campaign/record'
import { updateCampaign } from '@/lib/campaign/store'
import { OptionList } from './option-list'
import { TAB_LIST, TAB_TRIGGER } from './tab-style'

const NONE = 'kein'

/** The parts of the page with a text to pick; the landing page scrolls to the same names. */
type Part = 'heroZeile' | 'alltag' | 'zitat'

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

/**
 * The real landing page in a frame, scaled down. "Quellen anzeigen" and the
 * open tab go to the page as messages, so they work without a reload.
 */
function Preview({ id, sources, part }: { id: string; sources: boolean; part: Part }) {
  const [device, setDevice] = useState<'handy' | 'desktop'>('handy')
  const frame = useRef<HTMLIFrameElement>(null)
  const [boxRef, boxWidth] = useWidth<HTMLDivElement>()

  function post(message: object) {
    frame.current?.contentWindow?.postMessage(message, window.location.origin)
  }
  useEffect(() => post({ type: 'quellen', an: sources }), [sources])
  useEffect(() => post({ type: 'zeigen', teil: part }), [part])
  useEffect(() => {
    // The page says when it is on screen (first load, or Handy and Desktop switched): it gets both again.
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || (event.data as { type?: string })?.type !== 'bereit') return
      post({ type: 'quellen', an: sources })
      post({ type: 'zeigen', teil: part })
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [sources, part])

  const phone = { width: 390, scale: 308 / 390, height: 540 }
  const desktopScale = boxWidth / 1440
  const desktopHeight = Math.round(boxWidth * 0.66)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Ansicht" className="inline-flex rounded-full border border-linen-300 bg-card p-1">
          {(
            [
              ['handy', 'Handy', SmartphoneIcon],
              ['desktop', 'Desktop', MonitorIcon],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              aria-pressed={device === value}
              onClick={() => setDevice(value)}
              className={cn(
                'focus-ring flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors duration-150',
                device === value ? 'bg-petrol-950 text-chalk' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <a
          href={landingUrl(id)}
          target="_blank"
          rel="noreferrer"
          className="focus-ring flex items-center gap-1.5 rounded-sm text-sm font-semibold underline-offset-4 hover:underline"
        >
          In neuem Tab öffnen
          <ExternalLinkIcon className="size-4" aria-hidden="true" />
        </a>
      </div>

      <div ref={boxRef}>
        {device === 'handy' ? (
          <PhoneFrame className="mx-auto">
            <div style={{ width: 308, height: phone.height, overflow: 'hidden' }}>
              <iframe
                ref={frame}
                key="handy"
                title="Landingpage auf dem Handy"
                src={landingUrl(id)}
                style={{
                  width: phone.width,
                  height: phone.height / phone.scale,
                  border: 0,
                  transform: `scale(${phone.scale})`,
                  transformOrigin: 'top left',
                }}
              />
            </div>
          </PhoneFrame>
        ) : (
          <div className="overflow-hidden rounded-xl border border-linen-300 bg-card shadow-sm">
            <div className="flex h-8 items-center gap-1.5 border-b border-linen-300 px-3" aria-hidden="true">
              <span className="size-2.5 rounded-full bg-linen-300" />
              <span className="size-2.5 rounded-full bg-linen-300" />
              <span className="size-2.5 rounded-full bg-linen-300" />
            </div>
            {boxWidth > 0 && (
              <div style={{ height: desktopHeight, overflow: 'hidden' }}>
                <iframe
                  ref={frame}
                  key="desktop"
                  title="Landingpage auf dem Desktop"
                  src={landingUrl(id)}
                  style={{
                    width: 1440,
                    height: desktopHeight / desktopScale,
                    border: 0,
                    transform: `scale(${desktopScale})`,
                    transformOrigin: 'top left',
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function LandingTab({ kampagne, locked, fresh }: { kampagne: Kampagne; locked: boolean; fresh: boolean }) {
  const [sources, setSources] = useState(false)
  const [open, setOpen] = useState<Part>('heroZeile')
  const { anrede, ausDaten } = anredeOf(kampagne.fakten)
  const { auswahl } = kampagne
  const hero = heroOptions(kampagne.fakten)
  const alltag = alltagOptions(kampagne.fakten, anrede)

  function choose(change: Partial<Kampagne['auswahl']>) {
    updateCampaign(kampagne.id, (current) => ({ ...current, auswahl: { ...current.auswahl, ...change } }))
  }

  // A part without facts for any text has no tab.
  const parts: { part: Part; tab: string; list: React.ReactNode }[] = []
  if (hero.length > 0)
    parts.push({
      part: 'heroZeile',
      tab: 'Titelzeile',
      list: (
        <OptionList
          legend="Zeile unter dem Titel"
          legendHidden
          note="Der stärkste Vorteil, ganz oben auf der Seite."
          disabled={locked}
          value={auswahl.heroZeile ?? NONE}
          onChange={(value) => choose({ heroZeile: value })}
          options={hero.map((option) => ({ value: option.id, label: option.text.text }))}
        />
      ),
    })
  if (alltag.length > 0)
    parts.push({
      part: 'alltag',
      tab: 'Alltag',
      list: (
        <OptionList
          legend="„Dein Alltag bei uns“"
          legendHidden
          note="Der Absatz „Dein Alltag bei uns“ in der Mitte der Seite."
          disabled={locked}
          value={auswahl.alltag ?? NONE}
          onChange={(value) => choose({ alltag: value })}
          options={alltag.map((option) => ({ value: option.id, label: option.text.text }))}
        />
      ),
    })
  parts.push({
    part: 'zitat',
    tab: 'Zitat',
    list: (
      <OptionList
        legend="Zitat aus dem Gespräch"
        legendHidden
        note="Nur wörtliche Sätze des Kunden, an einen bestätigten Fakt gebunden. Vor der Freigabe stimmt der Kunde zu."
        disabled={locked}
        value={auswahl.zitat === null ? NONE : String(auswahl.zitat)}
        onChange={(value) =>
          // Another quote needs the customer's consent again.
          updateCampaign(kampagne.id, (current) => ({
            ...current,
            auswahl: { ...current.auswahl, zitat: value === NONE ? null : Number(value) },
            pruefung: { ...current.pruefung, zitatFreigegeben: false },
          }))
        }
        options={[
          ...kampagne.zitate.map((zitat, index) => ({
            value: String(index),
            label: <q className="italic">{zitat.text}</q>,
            meta: zitat.sprecher,
          })),
          { value: NONE, label: 'Kein Zitat auf der Seite' },
        ]}
      />
    ),
  })
  const shown = parts.some((entry) => entry.part === open) ? open : parts[0].part

  const enter = fresh ? 'animate-in fade-in slide-in-from-bottom-6 duration-500 fill-mode-backwards' : ''

  return (
    <div className="grid grid-cols-1 gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,42rem)_minmax(0,26rem)] lg:justify-between xl:grid-cols-[minmax(0,42rem)_minmax(0,34rem)]">
      <div className={cn(enter, 'delay-300 motion-reduce:animate-none')}>
        <p className="max-w-prose leading-relaxed text-muted-foreground">
          Feste Vorlage, Fakten nur aus den bestätigten Daten. Die Textvarianten im Ton des Kunden (
          {ausDaten ? `Anrede „${anrede}“ laut Daten` : 'keine Anrede in den Daten, daher „Sie“'}) hat die KI vorab
          geschrieben. Sie wählen hier aus; die Vorschau ändert sich sofort.
        </p>

        <Tabs.Root value={shown} onValueChange={(value) => setOpen(value as Part)} className="mt-7">
          <Tabs.List aria-label="Teil der Landingpage" className={TAB_LIST}>
            {parts.map(({ part, tab }) => (
              <Tabs.Trigger key={part} value={part} className={TAB_TRIGGER}>
                {tab}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {parts.map(({ part, list }) => (
            <Tabs.Content key={part} value={part} className="mt-6 focus-visible:outline-none">
              {list}
            </Tabs.Content>
          ))}
        </Tabs.Root>
      </div>

      <div className={cn('lg:sticky lg:top-6 lg:self-start', enter, 'motion-reduce:animate-none')}>
        <label className="mb-4 flex w-fit cursor-pointer items-center gap-3 font-semibold">
          <button
            type="button"
            role="switch"
            aria-checked={sources}
            onClick={() => setSources((on) => !on)}
            className={cn(
              'focus-ring relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200',
              sources ? 'bg-petrol-700' : 'bg-linen-300',
            )}
          >
            <span
              className={cn(
                'absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform duration-200',
                sources && 'translate-x-5',
              )}
            />
          </button>
          Quellen anzeigen
        </label>
        <Preview id={kampagne.id} sources={sources} part={shown} />
      </div>
    </div>
  )
}
