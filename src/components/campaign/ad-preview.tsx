/**
 * How an ad would look in a feed or as a story: a neutral phone layout, on
 * purpose not the look of any real app.
 */
import { ChevronUpIcon, EllipsisIcon } from 'lucide-react'
import type { AdCopy, CreativeContent, Format } from '@/lib/campaign/content'
import { KranichMark } from './brand'
import { BRAND, hasBrand } from './brand-tokens'
import { ScaledCreative } from './creative'

const SCREEN = 308

function Sender({ name, light }: { name: string; light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className="flex size-8 shrink-0 items-center justify-center rounded-full"
        style={{ background: BRAND.halm }}
        aria-hidden="true"
      >
        {hasBrand(name) ? (
          <KranichMark style={{ width: 15, height: 18 }} />
        ) : (
          <span className="text-sm font-bold">{name.charAt(0)}</span>
        )}
      </span>
      <span className="min-w-0 leading-tight">
        <span className={light ? 'block text-sm font-bold text-white' : 'block text-sm font-bold'}>{name}</span>
        <span className={light ? 'block text-xs text-white/80' : 'block text-xs text-muted-foreground'}>Anzeige</span>
      </span>
    </div>
  )
}

export function AdPreview({
  content,
  format,
  copy,
}: {
  content: CreativeContent
  format: Format
  copy: AdCopy | null
}) {
  const name = content.einrichtung.text

  if (format.id === '9x16') {
    return (
      <div className="relative bg-black" style={{ width: SCREEN }}>
        <ScaledCreative content={content} format={format} width={SCREEN} />
        <div className="absolute inset-x-0 top-0 bg-linear-to-b from-black/45 to-transparent px-3 pt-2.5 pb-8">
          <div className="mb-2.5 h-0.5 rounded-full bg-white/40">
            <div className="h-full w-1/3 rounded-full bg-white" />
          </div>
          <Sender name={name} light />
        </div>
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-1 bg-linear-to-t from-black/50 to-transparent pt-10 pb-4 text-white">
          <ChevronUpIcon className="size-4" aria-hidden="true" />
          <span className="rounded-full bg-white px-4 py-1.5 text-sm font-bold text-black">{content.cta}</span>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white text-[0.8125rem] text-ink" style={{ width: SCREEN }}>
      <div className="flex items-center justify-between px-3 py-2.5">
        <Sender name={name} />
        <EllipsisIcon className="size-4 text-muted-foreground" aria-hidden="true" />
      </div>
      {copy && (
        <div className="px-3 pb-2.5">
          <p className="line-clamp-3 leading-snug">{copy.primary.text}</p>
        </div>
      )}
      <ScaledCreative content={content} format={format} width={SCREEN} />
      <div className="flex items-center justify-between gap-3 bg-linen-200 px-3 py-2.5">
        <span className="min-w-0 leading-tight">
          <span className="block text-xs text-muted-foreground">Landingpage</span>
          <span className="block font-bold">{copy?.headline.text ?? content.titel.text}</span>
        </span>
        <span className="shrink-0 rounded-md bg-white px-3 py-1.5 text-xs font-bold ring-1 ring-linen-300">
          {content.cta}
        </span>
      </div>
    </div>
  )
}
