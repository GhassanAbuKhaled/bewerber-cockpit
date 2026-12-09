/**
 * The field band: one bar per field, coloured by its status and grouped like the tabs of the table
 * (after the position band of the tender agent). It counts what is open and leads to a field: a
 * click shows the field in the table, and a marker stays under the bar whose field the table shows.
 */
import { cn } from 'cn'
import { motion } from 'motion/react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { joinedValue, STATUS_LABELS, type FieldView } from '@/lib/customer-data'
import { BAR_TONE } from '@/lib/status-tone'

/** The empty column between two groups; with the 4 px gap on each side, groups stand 14 px apart. */
const GROUP_GAP = '0.375rem'

interface FieldBandProps {
  fields: FieldView[]
  /** The field the table shows after a click here or on the legend: its bar gets the marker. */
  shownKey: string | null
  onSelect: (field: FieldView) => void
}

export function FieldBand({ fields, shownKey, onSelect }: FieldBandProps) {
  // In the order of the tabs: group by group, each field once.
  const groups = useMemo(() => {
    let column = 1
    return [...new Set(fields.map((field) => field.gruppe))].map((name) => {
      const members = fields.filter((field) => field.gruppe === name)
      const group = { name, fields: members, start: column }
      column += members.length + 1
      return group
    })
  }, [fields])
  const columns = groups.map((group) => `repeat(${group.fields.length}, minmax(0, 1fr))`).join(` ${GROUP_GAP} `)
  const count = fields.length

  const box = useRef<HTMLDivElement>(null)
  const bars = useRef(new Map<string, HTMLButtonElement>())
  const [markerX, setMarkerX] = useState<number | null>(null)

  // Where the marker goes: the middle of the shown bar, again whenever the band changes its width.
  useLayoutEffect(() => {
    const container = box.current
    if (!container || !shownKey) return
    const observer = new ResizeObserver(() => {
      const bar = bars.current.get(shownKey)
      setMarkerX(bar ? bar.offsetLeft + bar.offsetWidth / 2 : null)
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [shownKey])

  let index = 0
  return (
    <div ref={box} className="relative mt-4">
      <div
        role="group"
        aria-label="Ein Strich je Feld"
        className="grid gap-x-1"
        style={{ gridTemplateColumns: columns }}
      >
        {groups.map((group) => [
          ...group.fields.map((field, position) => {
            const at = index++
            // Near the edges the tooltip grows inwards, so the page does not cut it off.
            const align = at < 2 ? 'left-0' : at >= count - 2 ? 'right-0' : 'left-1/2 -translate-x-1/2'
            return (
              <button
                key={field.key}
                ref={(element) => {
                  if (element) bars.current.set(field.key, element)
                  else bars.current.delete(field.key)
                }}
                type="button"
                onClick={() => onSelect(field)}
                aria-label={`${field.label}: ${STATUS_LABELS[field.anzeigeStatus]}. In der Tabelle zeigen`}
                // The bars sweep in once, from left to right, when the result appears.
                style={{
                  gridColumn: group.start + position,
                  gridRow: 1,
                  animationDelay: `${0.1 + (at / count) * 0.75}s`,
                }}
                className={cn(
                  'group focus-ring relative h-8 origin-bottom animate-bar-in cursor-pointer rounded-[3px] transition-[background-color,translate] duration-300 hover:-translate-y-0.5 motion-reduce:animate-none motion-reduce:hover:translate-y-0',
                  BAR_TONE[field.anzeigeStatus],
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none absolute bottom-full z-20 mb-2 w-max max-w-64 rounded-lg bg-petrol-950 px-2.5 py-1.5 text-left text-xs leading-snug text-chalk opacity-0 shadow-float transition-opacity duration-100 group-hover:opacity-100 group-focus-visible:opacity-100',
                    align,
                  )}
                >
                  <span className="block font-semibold">{field.label}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-chalk-muted">
                    <span className={cn('size-2 shrink-0 rounded-[2px]', BAR_TONE[field.anzeigeStatus])} />
                    {STATUS_LABELS[field.anzeigeStatus]}
                  </span>
                  {(field.entscheidung || field.angaben.length > 0) && (
                    <span className="mt-0.5 block truncate">{field.entscheidung?.wert ?? joinedValue(field)}</span>
                  )}
                </span>
              </button>
            )
          }),
          // The group's name under its bars; on a narrow screen there is no room, the tabs below name them.
          <p
            key={`name-${group.name}`}
            title={group.name}
            style={{ gridColumn: `${group.start} / span ${group.fields.length}`, gridRow: 2 }}
            className="mt-3 hidden truncate text-[0.8125rem] text-muted-foreground lg:block"
          >
            {group.name}
          </p>,
        ])}
      </div>

      {shownKey && markerX !== null && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute top-9 left-0 h-0 w-0 border-x-[5px] border-b-[6px] border-x-transparent border-b-petrol-950"
          initial={false}
          animate={{ x: markerX - 5 }}
          transition={{ type: 'spring', stiffness: 520, damping: 40 }}
        />
      )}
    </div>
  )
}
