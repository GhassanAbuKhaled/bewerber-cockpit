import { cn } from 'cn'
import { useState } from 'react'
import { PhoneFrame } from '@/components/phone-frame'
import { Checkbox } from '@/components/ui/checkbox'
import { adOptions, anredeOf, creativeContent, creativeId, FORMATS, type FormatId } from '@/lib/campaign/content'
import { ANGLE_LABELS, ANGLES, type Angle } from '@/lib/campaign/patterns'
import type { Kampagne } from '@/lib/campaign/record'
import { updateCampaign } from '@/lib/campaign/store'
import { useMediaQuery } from '@/lib/use-media-query'
import { AdPreview } from './ad-preview'
import { ScaledCreative } from './creative'
import { OptionList } from './option-list'

/**
 * Step 4, the ads: all nine creatives at once in one grid (rows: angles,
 * columns: formats), below it the ad texts of one angle at a time. The chosen
 * angle is the same everywhere: the row in the grid, the texts, the phone.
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
  // Every creative of a row has the same height, so the formats line up in columns.
  const wide = useMediaQuery('(min-width: 1280px)')
  const rowHeight = useMediaQuery('(min-width: 640px)') ? (wide ? 210 : 190) : 140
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
      <div className="min-w-0 space-y-10">
        <p className="max-w-prose leading-relaxed text-muted-foreground">
          Drei Blickwinkel, je drei Formate: feste HTML-Vorlagen mit den bestätigten Daten. Die Bilder sind eigene
          Illustrationen. Ein Klick auf ein Creative zeigt es in der Handy-Vorschau, das Häkchen nimmt es in die
          Kampagne.
        </p>

        <section aria-label="Alle Creatives">
          <ul className="space-y-6">
            {angles.map(({ angle, content }, angleIndex) => {
              const count = FORMATS.filter((format) => picked.has(creativeId(angle, format.id))).length
              return (
                <li key={angle} className="grid gap-x-6 gap-y-3 sm:grid-cols-[8.5rem_auto] sm:items-center">
                  <div>
                    <p
                      className={cn(
                        'display text-[1.5rem] transition-colors duration-150',
                        current.angle !== angle && 'text-ink-muted',
                      )}
                    >
                      {ANGLE_LABELS[angle]}
                    </p>
                    <p className="text-sm text-muted-foreground">{count} von 3 ausgewählt</p>
                  </div>
                  <ul className="flex items-end gap-3">
                    {FORMATS.map((format, formatIndex) => {
                      const id = creativeId(angle, format.id)
                      const active = current.angle === angle && shown.format === format.id
                      const width = Math.round((rowHeight * format.width) / format.height)
                      return (
                        <li
                          key={format.id}
                          style={{
                            width,
                            ...(fresh ? { animationDelay: `${(angleIndex * 3 + formatIndex) * 70}ms` } : {}),
                          }}
                          className={cn(
                            fresh &&
                              'animate-in fade-in zoom-in-95 duration-400 fill-mode-backwards motion-reduce:animate-none',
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
                          <label className="mt-2 flex cursor-pointer items-center gap-1.5 text-xs leading-tight">
                            <Checkbox
                              checked={picked.has(id)}
                              disabled={locked}
                              onCheckedChange={(checked) => toggle(id, checked === true)}
                              aria-label={`${ANGLE_LABELS[angle]}, ${format.label}: in die Kampagne`}
                            />
                            <span className="font-semibold">{format.id.replace('x', ':')}</span>
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                </li>
              )
            })}
          </ul>
          <p className="mt-5 text-sm text-muted-foreground">
            1:1 und 4:5 für den Feed (1080 × 1080, 1080 × 1350), 9:16 für Story und Reel (1080 × 1920).
          </p>
        </section>

        <section aria-labelledby="anzeigentext" className="max-w-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="anzeigentext" className="display text-[1.75rem]">
              Anzeigentext
            </h2>
            {/* A switch, not a second row of tabs: it picks the angle for the texts and for the phone. */}
            <div
              role="group"
              aria-label="Blickwinkel"
              className="inline-flex rounded-full border border-linen-300 bg-card p-1"
            >
              {angles.map(({ angle }) => (
                <button
                  key={angle}
                  type="button"
                  aria-pressed={current.angle === angle}
                  onClick={() => setShown((now) => ({ ...now, angle }))}
                  className={cn(
                    'focus-ring cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors duration-150',
                    current.angle === angle
                      ? 'bg-petrol-950 text-chalk'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {ANGLE_LABELS[angle]}
                </button>
              ))}
            </div>
          </div>
          {current.copies.length > 0 ? (
            <div className="mt-4">
              <OptionList
                key={current.angle}
                legend={`Drei Varianten für „${ANGLE_LABELS[current.angle]}“`}
                note="Primärtext, Überschrift und der Button „Jetzt bewerben“. Ein Mensch wählt eine Variante."
                disabled={locked}
                value={kampagne.auswahl.anzeigen[current.angle] ?? ''}
                onChange={(value) => chooseCopy(current.angle, value)}
                options={current.copies.map((copy) => ({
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
            <p className="mt-4 text-muted-foreground">Für diesen Blickwinkel fehlen Daten für einen Anzeigentext.</p>
          )}
        </section>

        <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">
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
