import { cn } from 'cn'
import { CircleCheckIcon, HourglassIcon, SparklesIcon, TriangleAlertIcon } from 'lucide-react'
import { formatDateTime } from '@/lib/format'
import type { Application } from '@/lib/queries'
import { useScoringPhase } from '@/lib/use-scoring-phase'

interface ScoringStateProps {
  application: Pick<Application, 'id' | 'created_at' | 'scoring_status' | 'scored_at' | 'scored_by'>
  /** Leave out the date of a finished scoring (lists). */
  compact?: boolean
  className?: string
}

/** Where the AI scoring of an application stands, in words. */
export function ScoringState({ application, compact = false, className }: ScoringStateProps) {
  const phase = useScoringPhase(application)
  const base = 'inline-flex items-center gap-1.5 text-[0.8125rem] font-medium'

  if (application.scoring_status === 'pending') {
    // n8n usually answers within seconds. After 20 of them the wording turns calm: nothing is lost.
    return phase === 'scoring' ? (
      <span className={cn(base, className)}>
        <SparklesIcon className="size-3.5 text-amber" aria-hidden="true" />
        <span className="sheen-text">KI bewertet …</span>
      </span>
    ) : (
      <span className={cn(base, 'h-6 rounded-full bg-honey-soft px-2.5 text-honey-ink', className)}>
        <HourglassIcon className="size-3.5" aria-hidden="true" />
        Bewertung ausstehend
      </span>
    )
  }

  if (application.scoring_status === 'failed') {
    return (
      <span className={cn(base, 'h-6 rounded-full bg-rust-soft px-2.5 text-rust', className)}>
        <TriangleAlertIcon className="size-3.5" aria-hidden="true" />
        Bewertung fehlgeschlagen
      </span>
    )
  }

  // Seed rows carry a prepared example score; only real workflow runs say "n8n".
  const byN8n = application.scored_by === 'n8n'
  return (
    <span
      className={cn('inline-flex flex-wrap items-center gap-x-1.5 text-[0.8125rem] text-muted-foreground', className)}
    >
      <span className="inline-flex items-center gap-1 font-medium text-moss">
        <CircleCheckIcon className="size-3.5" aria-hidden="true" />
        {byN8n ? 'Von n8n bewertet' : 'Beispielbewertung (Demo-Daten)'}
      </span>
      {!compact && application.scored_at && (
        <time dateTime={application.scored_at}>{formatDateTime(application.scored_at)}</time>
      )}
    </span>
  )
}
