import { cn } from 'cn'
import { CircleCheckIcon } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { Link } from 'react-router'
import { RecommendationChip, ScoreSlot } from '@/components/score-ring'
import { ScoringState } from '@/components/scoring-state'
import { StatusChip, StatusSelect } from '@/components/status-select'
import { fullName } from '@/lib/applicant'
import { formatDateTime, formatRelative } from '@/lib/format'
import type { Application } from '@/lib/queries'

interface ApplicationListProps {
  applications: Application[]
  /** Dashboard: every row is a link to the applicant's drawer. */
  hrefFor?: (application: Application) => string
  /** Live demo: rows open the drawer in place. */
  onOpen?: (application: Application) => void
  className?: string
}

const OPEN_CLASS =
  'focus-ring cursor-pointer rounded-sm text-left font-semibold text-foreground after:absolute after:inset-0 after:rounded-[inherit]'

/**
 * Applications as rows: score, who, what the AI says, where it stands.
 * A row that arrives while the page is open slides in from the top with a
 * honey highlight that fades. The layout follows the width of the container,
 * not the window, because the list also lives in the narrower live demo.
 */
export function ApplicationList({ applications, hrefFor, onOpen, className }: ApplicationListProps) {
  return (
    <ul className={cn('overflow-hidden rounded-2xl border border-linen-300 bg-card', className)}>
      <AnimatePresence initial={false} mode="popLayout">
        {applications.map((application) => {
          const name = fullName(application)
          const scoredByN8n = application.scoring_status === 'done' && application.scored_by === 'n8n'

          return (
            <m.li
              key={application.id}
              layout="position"
              initial={{ opacity: 0, y: -18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
              className="group relative border-b border-linen-300 bg-card transition-colors duration-150 last:border-b-0 hover:bg-petrol-50/60"
            >
              {/* Highlight of a newly arrived row. Rows that were there from the start skip it. */}
              <m.span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-honey-soft"
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 2.6, delay: 0.4, ease: 'easeOut' }}
              />

              <div className="relative grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-2.5 px-4 py-4 @xl:grid-cols-[auto_minmax(0,1fr)_auto] @xl:px-5">
                <ScoreSlot application={application} />

                <div className="min-w-0 @5xl:grid @5xl:grid-cols-[minmax(17rem,0.9fr)_minmax(0,2fr)] @5xl:gap-8">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      {hrefFor ? (
                        <Link to={hrefFor(application)} className={OPEN_CLASS}>
                          {name}
                        </Link>
                      ) : (
                        <button type="button" onClick={() => onOpen?.(application)} className={OPEN_CLASS}>
                          {name}
                        </button>
                      )}
                      {application.scoring_status === 'done' && (
                        <RecommendationChip recommendation={application.ai_recommendation} />
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-sm text-muted-foreground">{application.job?.title}</p>
                  </div>

                  <div className="mt-2 min-w-0 @5xl:mt-0">
                    {application.scoring_status === 'done' ? (
                      <>
                        {application.ai_summary && (
                          <p className="line-clamp-2 max-w-[68ch] text-sm leading-snug text-pretty">
                            {application.ai_summary}
                          </p>
                        )}
                        {scoredByN8n && (
                          <p className="mt-1.5 flex items-center gap-1 text-[0.8125rem] font-medium text-moss">
                            <CircleCheckIcon className="size-3.5" aria-hidden="true" />
                            Von n8n bewertet
                          </p>
                        )}
                      </>
                    ) : (
                      <ScoringState application={application} compact />
                    )}
                  </div>
                </div>

                <div className="col-start-2 flex items-center gap-3 @xl:col-start-auto @xl:flex-col @xl:items-end @xl:gap-2">
                  <StatusChip status={application.status} className="@xl:hidden" />
                  <StatusSelect
                    applicationId={application.id}
                    status={application.status}
                    name={name}
                    className="relative z-10 hidden w-36 data-[size=default]:h-9 @xl:flex"
                  />
                  <time
                    dateTime={application.created_at}
                    title={formatDateTime(application.created_at)}
                    className="text-[0.8125rem] text-muted-foreground"
                  >
                    {formatRelative(application.created_at)}
                  </time>
                </div>
              </div>
            </m.li>
          )
        })}
      </AnimatePresence>
    </ul>
  )
}
