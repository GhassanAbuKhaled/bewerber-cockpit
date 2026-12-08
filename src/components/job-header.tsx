import { cn } from 'cn'
import { ClockIcon } from 'lucide-react'
import { COLUMN, JOB_COLUMN_SPLIT } from '@/components/apply-layout'
import type { PublicJob } from '@/lib/queries'

interface JobHeaderProps {
  job: PublicJob
  variant: 'page' | 'phone'
  embedded: boolean
  compact: boolean
}

/** The petrol band above the short application: which job, where, and how little it takes. */
export function JobHeader({ job, variant, embedded, compact }: JobHeaderProps) {
  const small = variant === 'phone'
  const Heading = embedded ? 'h2' : 'h1'
  return (
    <div className="on-petrol shrink-0 bg-petrol-900 text-chalk">
      <div
        className={cn(COLUMN, small ? 'pt-3 pb-4' : compact ? 'pt-5 pb-5' : 'pt-6 pb-7', !small && JOB_COLUMN_SPLIT)}
      >
        <Heading
          className={cn(
            'display',
            small ? 'text-[1.3125rem]' : compact ? 'text-2xl lg:text-[2.25rem]' : 'text-[2rem] lg:text-[2.5rem]',
          )}
        >
          {job.title}
        </Heading>
        <p className={cn('text-chalk-muted', small ? 'mt-1 text-sm' : 'mt-2')}>
          {job.client?.name}, {job.city}
        </p>
        {!small && !compact && (
          <>
            <p className="mt-4 max-w-prose text-[0.9375rem] leading-relaxed text-chalk/90">{job.description}</p>
            <p className="mt-4 flex items-center gap-2 text-sm font-medium text-honey">
              <ClockIcon className="size-4" aria-hidden="true" />
              Etwa eine Minute. Kein Lebenslauf nötig.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
