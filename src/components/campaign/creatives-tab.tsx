import { cn } from 'cn'
import { Tabs } from 'radix-ui'
import { useEffect, useRef, useState } from 'react'
import { PhoneFrame } from '@/components/phone-frame'
import { Checkbox } from '@/components/ui/checkbox'
import { adOptions, anredeOf, creativeContent, creativeId, FORMATS, type FormatId } from '@/lib/campaign/content'
import { ANGLE_LABELS, ANGLES, type Angle } from '@/lib/campaign/patterns'
import type { Kampagne } from '@/lib/campaign/record'
import { updateCampaign } from '@/lib/campaign/store'
import { AdPreview } from './ad-preview'
import { ScaledCreative } from './creative'
import { OptionList } from './option-list'

const GAP = 16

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
 * Step 4, the ads: one tab per angle (salary, team, flexibility) with its three
 * creatives and its three ad texts. The open tab also decides what the phone
 * shows. The tabs are underlined, so they read as a level below the pill tabs
 * of the page.
 */
export function CreativesTab({ kampagne, locked, fresh }: { kampagne: Kampagne; locked: boolean; fresh: boolean }) {
  const { anrede } = anredeOf(kampagne.fakten)
  const angles = ANGLES.flatMap((angle) => {
    const content = creativeContent(kampagne.fakten, anrede, angle)
    return content ? [{ angle, content, copies: adOptions(kampagne.fakten, anrede, angle) }] : []
  })
  const [shown, setShown] = useState<{ angle: Angle; format: FormatId }>({
    angle: angles[0]?.angle ?? 'gehalt',
    format: '4x5',
  })
  // The three formats of a tab share one height and fill the column, up to 300 px high.
  const [rowRef, rowWidth] = useWidth<HTMLDivElement>()
  const ratios = FORMATS.reduce((sum, format) => sum + format.width / format.height, 0)
  const height = Math.max(120, Math.min(300, Math.floor((rowWidth - GAP * (FORMATS.length - 1)) / ratios)))
  const roomy = height >= 220
  const picked = new Set(kampagne.auswahl.creatives)

  if (angles.length === 0)
    return <p className="text-muted-foreground">Für keine Variante sind genug bestätigte Daten da.</p>

  function toggle(id: string, on: boolean) {
    updateCampaign(kampagne.id, (current) => ({
      ...current,
      auswahl: {
        ...current.auswahl,
        creatives: on
          ? [...new Set([...current.auswahl.creatives, id])]
          : current.auswahl.creatives.filter((entry) => entry !== id),
      },
    }))
  }

  function chooseCopy(angle: Angle, id: string) {
    updateCampaign(kampagne.id, (current) => ({
      ...current,
      auswahl: { ...current.auswahl, anzeigen: { ...current.auswahl.anzeigen, [angle]: id } },
    }))
  }

  const current = angles.find((entry) => entry.angle === shown.angle) ?? angles[0]
  const previewFormat = FORMATS.find((format) => format.id === shown.format) ?? FORMATS[0]
  const previewCopy = current.copies.find((copy) => copy.id === kampagne.auswahl.anzeigen[current.angle]) ?? null

  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div ref={rowRef} className="min-w-0">
        <p className="max-w-prose leading-relaxed text-muted-foreground">
          Drei Blickwinkel, je drei Formate: feste HTML-Vorlagen mit den bestätigten Daten. Die Bilder sind eigene
          Illustrationen. Ein Klick auf ein Creative zeigt es in der Handy-Vorschau, das Häkchen nimmt es in die
          Kampagne.
        </p>

        <Tabs.Root
          value={current.angle}
          onValueChange={(value) => setShown((now) => ({ ...now, angle: value as Angle }))}
          className="mt-7"
        >
          <Tabs.List aria-label="Blickwinkel" className="flex gap-5 border-b border-linen-300 sm:gap-7">
            {angles.map(({ angle }) => {
              const count = FORMATS.filter((format) => picked.has(creativeId(angle, format.id))).length
              return (
                <Tabs.Trigger
                  key={angle}
                  value={angle}
                  className={cn(
                    'focus-ring -mb-px flex cursor-pointer items-baseline gap-2 border-b-2 border-transparent pb-2.5 font-display text-[1.1875rem] text-ink-muted sm:text-[1.375rem] transition-colors duration-150 hover:text-foreground',
                    'data-[state=active]:border-petrol-950 data-[state=active]:text-foreground',
                  )}
                >
                  {ANGLE_LABELS[angle]}
                  <span className="font-sans text-xs text-muted-foreground sm:text-sm" aria-hidden="true">
                    {count}/3
                  </span>
                  <span className="sr-only">, {count} von 3 ausgewählt</span>
                </Tabs.Trigger>
              )
            })}
          </Tabs.List>

          {angles.map(({ angle, content, copies }) => (
            <Tabs.Content key={angle} value={angle} className="mt-7 space-y-10 focus-visible:outline-none">
              {/* Drawn once the column is measured, so the images do not jump in size. */}
              <ul className="flex items-end" style={{ gap: GAP, visibility: rowWidth > 0 ? undefined : 'hidden' }}>
                {FORMATS.map((format, index) => {
                  const id = creativeId(angle, format.id)
                  const active = shown.format === format.id
                  const width = Math.round((height * format.width) / format.height)
                  return (
                    <li
                      key={format.id}
                      style={{ width, ...(fresh ? { animationDelay: `${index * 90}ms` } : {}) }}
                      className={cn(
                        fresh &&
                          'animate-in fade-in slide-in-from-bottom-3 duration-400 fill-mode-backwards motion-reduce:animate-none',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setShown({ angle, format: format.id })}
                        aria-pressed={active}
                        aria-label={`${ANGLE_LABELS[angle]}, ${format.label}: im Handy zeigen`}
                        className={cn(
                          'focus-ring block cursor-pointer overflow-hidden rounded-lg ring-offset-2 ring-offset-linen transition-[box-shadow,transform,opacity] duration-200 hover:-translate-y-0.5',
                          active ? 'ring-2 ring-petrol-700' : 'ring-1 ring-linen-300',
                          !picked.has(id) && 'opacity-50',
                        )}
                      >
                        <ScaledCreative content={content} format={format} width={width} />
                      </button>
                      <label className="mt-2.5 flex cursor-pointer items-start gap-2 text-sm leading-tight">
                        <Checkbox
                          className="mt-0.5"
                          checked={picked.has(id)}
                          disabled={locked}
                          onCheckedChange={(checked) => toggle(id, checked === true)}
                          aria-label={`${ANGLE_LABELS[angle]}, ${format.label}: in die Kampagne`}
                        />
                        <span>
                          <span className="font-semibold">{roomy ? format.label : format.id.replace('x', ':')}</span>
                          {roomy && (
                            <span className="block text-xs text-muted-foreground">
                              {format.width} × {format.height}
                            </span>
                          )}
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>

              {copies.length > 0 ? (
                <div className="max-w-2xl">
                  <OptionList
                    legend="Anzeigentext"
                    note="Primärtext, Überschrift und der Button „Jetzt bewerben“. Ein Mensch wählt eine Variante."
                    disabled={locked}
                    value={kampagne.auswahl.anzeigen[angle] ?? ''}
                    onChange={(value) => chooseCopy(angle, value)}
                    options={copies.map((copy) => ({
                      value: copy.id,
                      label: (
                        <>
                          <span className="block font-bold">{copy.headline.text}</span>
                          <span className="mt-1 block text-[0.9375rem] leading-relaxed whitespace-pre-line">
                            {copy.primary.text}
                          </span>
                        </>
                      ),
                      meta: `Überschrift: ${copy.headline.text.length} Zeichen`,
                    }))}
                  />
                </div>
              ) : (
                <p className="text-muted-foreground">Für diesen Blickwinkel fehlen Daten für einen Anzeigentext.</p>
              )}
            </Tabs.Content>
          ))}
        </Tabs.Root>

        <p className="mt-10 max-w-prose text-sm leading-relaxed text-muted-foreground">
          Die Dateien für den Upload (PNG, 1080 px breit) schreibt ein Playwright-Skript:{' '}
          <code className="rounded bg-linen-200 px-1.5 py-0.5">npm run creatives</code>
        </p>
      </div>

      <div className="lg:sticky lg:top-6 lg:self-start">
        <PhoneFrame className="mx-auto">
          <div
            className={cn(
              'scrollbar-none overflow-y-auto bg-white',
              // A story fills the screen exactly: 308 px wide at 9:16.
              previewFormat.id === '9x16' ? 'h-[34.25rem]' : 'h-[37.5rem]',
            )}
          >
            <AdPreview content={current.content} format={previewFormat} copy={previewCopy} />
          </div>
        </PhoneFrame>
        <p className="mt-3 text-center text-sm text-muted-foreground">
          {ANGLE_LABELS[current.angle]}, {previewFormat.label}. Neutrale Vorschau, keine echte App.
        </p>
      </div>
    </div>
  )
}
