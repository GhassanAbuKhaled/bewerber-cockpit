import { cn } from 'cn'
import { ExternalLinkIcon, Maximize2Icon, Minimize2Icon, MonitorIcon, SmartphoneIcon } from 'lucide-react'
import { Dialog, Tabs } from 'radix-ui'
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

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height }),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}

/**
 * A frame of the real landing page. "Quellen anzeigen" and the open tab go to
 * the page as messages, so they work without a reload.
 */
function useLandingFrame(sources: boolean, part: Part) {
  const frame = useRef<HTMLIFrameElement>(null)

  function post(message: object) {
    frame.current?.contentWindow?.postMessage(message, window.location.origin)
  }
  useEffect(() => post({ type: 'quellen', an: sources }), [sources])
  useEffect(() => post({ type: 'zeigen', teil: part }), [part])
  useEffect(() => {
    // The page says when it is on screen (first load, Handy and Desktop switched, or enlarged): it gets both again.
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || (event.data as { type?: string })?.type !== 'bereit') return
      post({ type: 'quellen', an: sources })
      post({ type: 'zeigen', teil: part })
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [sources, part])

  return frame
}

/** The desktop page as large as the window allows: 1440 px wide, scaled down to fit, never up. */
function LargeDesktop({ id, sources, part }: { id: string; sources: boolean; part: Part }) {
  const frame = useLandingFrame(sources, part)
  const [boxRef, box] = useSize<HTMLDivElement>()
  const width = Math.max(1440, box.width)
  const scale = box.width / width

  return (
    <div ref={boxRef} className="min-h-0 flex-1 overflow-hidden">
      {box.width > 0 && (
        <iframe
          ref={frame}
          title="Landingpage auf dem Desktop, vergrößert"
          src={landingUrl(id)}
          style={{
            width,
            height: box.height / scale,
            border: 0,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        />
      )}
    </div>
  )
}

function SourcesSwitch({
  on,
  onChange,
  className,
}: {
  on: boolean
  onChange: (on: boolean) => void
  className?: string
}) {
  return (
    <label className={cn('flex w-fit cursor-pointer items-center gap-3 font-semibold', className)}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => onChange(!on)}
        className={cn(
          'focus-ring relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200',
          on ? 'bg-petrol-700' : 'bg-linen-300',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform duration-200',
            on && 'translate-x-5',
          )}
        />
      </button>
      Quellen anzeigen
    </label>
  )
}

function Preview({
  id,
  sources,
  onSources,
  part,
}: {
  id: string
  sources: boolean
  onSources: (on: boolean) => void
  part: Part
}) {
  const [device, setDevice] = useState<'handy' | 'desktop'>('handy')
  const [large, setLarge] = useState(false)
  const frame = useLandingFrame(sources, part)
  const [boxRef, { width: boxWidth }] = useSize<HTMLDivElement>()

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
            <div className="flex h-8 items-center gap-1.5 border-b border-linen-300 pr-1.5 pl-3">
              <span className="size-2.5 rounded-full bg-linen-300" aria-hidden="true" />
              <span className="size-2.5 rounded-full bg-linen-300" aria-hidden="true" />
              <span className="size-2.5 rounded-full bg-linen-300" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setLarge(true)}
                className="focus-ring ml-auto flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-muted-foreground transition-colors duration-150 hover:bg-linen-200 hover:text-foreground"
              >
                <Maximize2Icon className="size-3.5" aria-hidden="true" />
                Vergrößern
              </button>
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

      <Dialog.Root open={large} onOpenChange={setLarge}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-60 bg-petrol-950/50 duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-3 z-60 flex flex-col overflow-hidden rounded-xl border border-linen-300 bg-card shadow-float duration-200 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:inset-6"
          >
            <div className="flex h-11 shrink-0 items-center gap-1.5 border-b border-linen-300 pr-2 pl-4">
              <span className="size-3 rounded-full bg-linen-300" aria-hidden="true" />
              <span className="size-3 rounded-full bg-linen-300" aria-hidden="true" />
              <span className="size-3 rounded-full bg-linen-300" aria-hidden="true" />
              <Dialog.Title className="ml-3 truncate text-sm font-semibold">Landingpage auf dem Desktop</Dialog.Title>
              <div className="ml-auto flex shrink-0 items-center gap-1">
                <SourcesSwitch on={sources} onChange={onSources} className="mr-2 text-sm" />
                <span className="mr-1 h-5 w-px bg-linen-300" aria-hidden="true" />
                <a
                  href={landingUrl(id)}
                  target="_blank"
                  rel="noreferrer"
                  className="focus-ring flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-semibold transition-colors duration-150 hover:bg-linen-200"
                >
                  <span className="hidden sm:inline">In neuem Tab öffnen</span>
                  <ExternalLinkIcon className="size-4" aria-hidden="true" />
                </a>
                <Dialog.Close className="focus-ring flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-semibold transition-colors duration-150 hover:bg-linen-200">
                  <Minimize2Icon className="size-4" aria-hidden="true" />
                  Verkleinern
                </Dialog.Close>
              </div>
            </div>
            <LargeDesktop id={id} sources={sources} part={part} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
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
          Jede Zahl und jeder Vorteil stammt aus den bestätigten Daten. Die Textvarianten hat die KI vorab im Ton des
          Kunden geschrieben ({ausDaten ? `Anrede „${anrede}“ laut Daten` : 'keine Anrede in den Daten, daher „Sie“'}).
          Sie wählen aus, die Vorschau folgt sofort.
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
        <SourcesSwitch on={sources} onChange={setSources} className="mb-4" />
        <Preview id={kampagne.id} sources={sources} onSources={setSources} part={shown} />
      </div>
    </div>
  )
}
