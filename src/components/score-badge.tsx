import { cn } from 'cn'
import { isRecommendation, RECOMMENDATION_LABELS } from '@/lib/labels'
import { RECOMMENDATION_TONE } from '@/lib/score-style'

interface ScoreBadgeProps {
  score: number | null
  recommendation: string | null
  size?: 'md' | 'lg'
  className?: string
}

/**
 * The AI score (0–100). The colour comes from the recommendation, and the
 * recommendation is always written out next to it, so colour is never the
 * only signal.
 */
export function ScoreBadge({ score, recommendation, size = 'md', className }: ScoreBadgeProps) {
  const known = isRecommendation(recommendation) ? recommendation : null
  const box = score === null || !known ? 'bg-muted text-muted-foreground' : RECOMMENDATION_TONE[known].box

  return (
    <span
      className={cn(
        'tabular inline-flex shrink-0 items-center justify-center rounded-md font-bold',
        size === 'lg' ? 'size-16 text-3xl' : 'size-11 text-lg',
        box,
        className,
      )}
      aria-label={score === null ? 'Noch kein Score' : `Score ${score} von 100`}
    >
      {score ?? '–'}
    </span>
  )
}

export function RecommendationLabel({ recommendation }: { recommendation: string | null }) {
  if (!isRecommendation(recommendation)) return null
  return (
    <span className={cn('text-sm font-bold', RECOMMENDATION_TONE[recommendation].text)}>
      {RECOMMENDATION_LABELS[recommendation]}
    </span>
  )
}
