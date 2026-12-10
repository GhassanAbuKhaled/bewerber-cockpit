import { cn } from 'cn'
import { useState } from 'react'
import { PhoneFrame } from '@/components/phone-frame'
import { Checkbox } from '@/components/ui/checkbox'
import { adOptions, anredeOf, creativeContent, creativeId, FORMATS, type FormatId } from '@/lib/campaign/content'
import { ANGLE_LABELS, ANGLES, type Angle } from '@/lib/campaign/patterns'
import type { Kampagne } from '@/lib/campaign/record'
import { updateCampaign } from '@/lib/campaign/store'
import { AdPreview } from './ad-preview'
import { ScaledCreative } from './creative'
import { OptionList } from './option-list'

const THUMB = 168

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

  const preview = angles.find((entry) => entry.angle === shown.angle) ?? angles[0]
  const previewFormat = FORMATS.find((format) => format.id === shown.format) ?? FORMATS[0]
  const previewCopy = preview.copies.find((copy) => copy.id === kampagne.auswahl.anzeigen[preview.angle]) ?? null

  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="space-y-12">
        <p className="max-w-prose leading-relaxed text-muted-foreground">
          Drei Blickwinkel, je drei Formate: feste HTML-Vorlagen mit den bestätigten Daten. Die Bilder sind eigene
          Illustrationen. Ein Klick auf ein Creative zeigt es in der Handy-Vorschau.
        </p>
        {angles.map(({ angle, content, copies }, angleIndex) => (
          <section key={angle} aria-labelledby={`winkel-${angle}`}>
            <h2 id={`winkel-${angle}`} className="display text-[1.75rem]">
              {ANGLE_LABELS[angle]}
            </h2>
            <ul className="mt-4 flex flex-wrap items-end gap-4">
              {FORMATS.map((format, formatIndex) => {
                const id = creativeId(angle, format.id)
                const active = shown.angle === angle && shown.format === format.id
                return (
                  <li
                    key={format.id}
                    className={cn(
                      fresh &&
                        'animate-in fade-in zoom-in-95 duration-400 fill-mode-backwards motion-reduce:animate-none',
                    )}
                    style={fresh ? { animationDelay: `${(angleIndex * 3 + formatIndex) * 70}ms` } : undefined}
                  >
                    <button
                      type="button"
                      onClick={() => setShown({ angle, format: format.id })}
                      aria-pressed={active}
                      aria-label={`${ANGLE_LABELS[angle]}, ${format.label}: im Handy zeigen`}
                      className={cn(
                        'focus-ring block cursor-pointer overflow-hidden rounded-lg ring-offset-2 ring-offset-linen transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5',
                        active ? 'ring-2 ring-petrol-700' : 'ring-1 ring-linen-300',
                        !picked.has(id) && 'opacity-55',
                      )}
                    >
                      <ScaledCreative content={content} format={format} width={THUMB} />
                    </button>
                    <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm">
                      <Checkbox
                        checked={picked.has(id)}
                        disabled={locked}
                        onCheckedChange={(checked) => toggle(id, checked === true)}
                      />
                      <span>
                        <span className="font-semibold">{format.label}</span>
                        <span className="block text-xs text-muted-foreground">
                          {format.width} × {format.height}
                        </span>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
            {copies.length > 0 && (
              <div className="mt-6 max-w-2xl">
                <OptionList
                  legend="Anzeigentext"
                  disabled={locked}
                  value={kampagne.auswahl.anzeigen[angle] ?? ''}
                  onChange={(value) => {
                    chooseCopy(angle, value)
                    setShown((current) => ({ ...current, angle }))
                  }}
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
            )}
          </section>
        ))}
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
            <AdPreview content={preview.content} format={previewFormat} copy={previewCopy} />
          </div>
        </PhoneFrame>
        <p className="mt-3 text-center text-sm text-muted-foreground">
          {ANGLE_LABELS[preview.angle]}, {previewFormat.label}. Neutrale Vorschau, keine echte App.
        </p>
      </div>
    </div>
  )
}
