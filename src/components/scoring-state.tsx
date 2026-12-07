import { cn } from 'cn'
import { formatDateTime } from '@/lib/format'

interface ScoringStateProps {
  scoringStatus: string
  scoredAt: string | null
  scoredBy: string | null
  className?: string
}

/** Where the AI scoring of an application stands. */
export function ScoringState({ scoringStatus, scoredAt, scoredBy, className }: ScoringStateProps) {
  if (scoringStatus === 'pending') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md bg-marker-soft px-2 py-1 text-sm font-medium text-marker-ink',
          className,
        )}
      >
        <span aria-hidden="true">⏳</span> Bewertung ausstehend
      </span>
    )
  }

  if (scoringStatus === 'failed') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md bg-pen-red-soft px-2 py-1 text-sm font-medium text-pen-red',
          className,
        )}
      >
        <span aria-hidden="true">⚠️</span> Bewertung fehlgeschlagen
      </span>
    )
  }

  // Seed rows carry a prepared example score; only real workflow runs say "n8n".
  const byN8n = scoredBy === 'n8n'
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground', className)}>
      <span className="font-medium text-pen-green">
        <span aria-hidden="true">✅</span> {byN8n ? 'Von n8n bewertet' : 'Beispielbewertung (Demo-Daten)'}
      </span>
      {scoredAt && <time dateTime={scoredAt}>{formatDateTime(scoredAt)}</time>}
    </span>
  )
}
