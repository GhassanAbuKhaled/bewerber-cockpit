import { cn } from 'cn'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { useMemo } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { computeKpis } from '@/lib/kpis'
import type { Application } from '@/lib/queries'

interface KpiRowProps {
  applications: Application[] | undefined
  /** Distinct applicants in today's contact log. Undefined while loading. */
  contactsToday: number | undefined
  className?: string
}

/**
 * The day at a glance: four numbers in one band. A number that changes rolls
 * into place. In a narrow container (a phone) the band is a slim strip, so the
 * list below it stays on the first screen.
 */
export function KpiRow({ applications, contactsToday, className }: KpiRowProps) {
  const kpis = useMemo(() => (applications ? computeKpis(applications) : null), [applications])

  const items = [
    {
      label: 'Neu heute',
      value: kpis?.newToday,
      note: kpis ? `von ${kpis.total} insgesamt` : '',
      highlight: Boolean(kpis && kpis.newToday > 0),
    },
    {
      label: 'Ø Score',
      title: 'Durchschnittlicher Score',
      value: kpis ? (kpis.averageScore ?? '–') : undefined,
      note: kpis ? (kpis.scoredCount === 1 ? 'aus 1 Bewertung' : `aus ${kpis.scoredCount} Bewertungen`) : '',
    },
    {
      label: 'Offen',
      value: kpis?.open,
      note: 'noch im Verfahren',
    },
    {
      label: 'Heute kontaktiert',
      short: 'Kontaktiert',
      value: contactsToday,
      note: 'per WhatsApp',
    },
  ]

  return (
    <dl className={cn('grid grid-cols-4 overflow-hidden rounded-2xl border border-linen-300 bg-card', className)}>
      {items.map((item, index) => (
        <div
          key={item.label}
          className={cn(
            'relative min-w-0 border-linen-300 px-3 py-3 @xl:px-4 @xl:py-4 @3xl:px-5 @3xl:py-5',
            index > 0 && 'border-l',
          )}
        >
          <dt className="flex items-center gap-2 text-xs whitespace-nowrap text-muted-foreground @xl:text-sm">
            {item.short ? (
              <>
                <span className="@xl:hidden">{item.short}</span>
                <span className="hidden @xl:inline">{item.label}</span>
              </>
            ) : item.title ? (
              <abbr title={item.title} className="no-underline">
                {item.label}
              </abbr>
            ) : (
              item.label
            )}
            {item.highlight && (
              <span
                className="absolute top-2 right-2 size-1.5 rounded-full bg-honey @xl:static @xl:size-2"
                aria-hidden="true"
              />
            )}
          </dt>
          <dd className="mt-0.5 @xl:mt-1">
            <span className="tabular display relative block h-8 overflow-hidden text-[1.625rem] leading-8 @xl:h-10 @xl:text-[2.25rem] @xl:leading-10">
              {item.value === undefined ? (
                <Skeleton className="mt-1 h-6 w-10 @xl:h-8 @xl:w-12" />
              ) : (
                <AnimatePresence mode="popLayout" initial={false}>
                  <m.span
                    key={String(item.value)}
                    className="block"
                    initial={{ y: 14, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -14, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                  >
                    {item.value}
                  </m.span>
                </AnimatePresence>
              )}
            </span>
            <span className="mt-1 hidden text-[0.8125rem] leading-snug text-muted-foreground @xl:block">
              {item.note}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  )
}
