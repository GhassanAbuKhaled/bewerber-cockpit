import { cn } from 'cn'
import { HourglassIcon, TriangleAlertIcon } from 'lucide-react'
import { animate, AnimatePresence, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useRef } from 'react'
import { isRecommendation, RECOMMENDATION_LABELS } from '@/lib/labels'
import type { Application } from '@/lib/queries'
import { RECOMMENDATION_TONE } from '@/lib/score-style'
import { useScoringPhase } from '@/lib/use-scoring-phase'

type RingSize = 'sm' | 'md' | 'lg'

const SIZES: Record<RingSize, { box: string; stroke: number; text: string; icon: string }> = {
  sm: { box: 'size-9', stroke: 4, text: 'text-[0.8125rem]', icon: 'size-3.5' },
  md: { box: 'size-12', stroke: 4, text: 'text-base', icon: 'size-4' },
  lg: { box: 'size-20', stroke: 3.5, text: 'text-[1.75rem]', icon: 'size-6' },
}

const RADIUS = 19
/** Draws the ring and counts the number up. The one slow animation in the app: it is the result arriving. */
const REVEAL = { duration: 0.65, ease: [0.22, 1, 0.36, 1] } as const

interface ScoreRingProps {
  score: number | null
  recommendation: string | null
  size?: RingSize
  /** Draw the ring from zero. Off for rings that were already there. */
  reveal?: boolean
  className?: string
}

/**
 * The AI score (0–100) as a ring. The colour comes from the recommendation;
 * the number is always written inside and the recommendation next to it, so
 * colour is never the only signal.
 */
export function ScoreRing({ score, recommendation, size = 'md', reveal = false, className }: ScoreRingProps) {
  const reduceMotion = useReducedMotion()
  const numberRef = useRef<HTMLSpanElement>(null)
  const { box, stroke, text } = SIZES[size]
  const known = isRecommendation(recommendation) ? recommendation : null
  const color = score === null || !known ? 'var(--petrol-300)' : RECOMMENDATION_TONE[known].stroke
  const animated = reveal && !reduceMotion && score !== null

  useEffect(() => {
    if (!animated || score === null) return
    const controls = animate(0, score, {
      ...REVEAL,
      onUpdate: (value) => {
        if (numberRef.current) numberRef.current.textContent = String(Math.round(value))
      },
    })
    return () => controls.stop()
  }, [animated, score])

  const label =
    score === null
      ? 'Noch kein Score'
      : `Score ${score} von 100${known ? `, Empfehlung: ${RECOMMENDATION_LABELS[known]}` : ''}`

  return (
    <span
      className={cn('relative inline-flex shrink-0 items-center justify-center', box, className)}
      role="img"
      aria-label={label}
    >
      <svg viewBox="0 0 44 44" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="22" cy="22" r={RADIUS} fill="none" stroke="var(--linen-300)" strokeWidth={stroke} />
        {score !== null && score > 0 && (
          <m.circle
            cx="22"
            cy="22"
            r={RADIUS}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100 100"
            initial={animated ? { strokeDashoffset: 100 } : false}
            animate={{ strokeDashoffset: 100 - score }}
            transition={REVEAL}
          />
        )}
      </svg>
      <span
        ref={numberRef}
        className={cn('tabular relative leading-none font-semibold text-foreground', text)}
        aria-hidden="true"
      >
        {score ?? '–'}
      </span>
    </span>
  )
}

/** Ring-shaped placeholder while the AI is at work, waiting, or has failed. */
function RingState({ kind, size }: { kind: 'scoring' | 'waiting' | 'failed'; size: RingSize }) {
  const { box, stroke, icon } = SIZES[size]
  const label =
    kind === 'scoring' ? 'KI bewertet' : kind === 'waiting' ? 'Bewertung ausstehend' : 'Bewertung fehlgeschlagen'

  return (
    <span
      className={cn('relative inline-flex shrink-0 items-center justify-center', box)}
      role="img"
      aria-label={label}
    >
      <svg
        viewBox="0 0 44 44"
        className={cn('absolute inset-0 size-full', kind === 'scoring' && 'animate-sweep')}
        aria-hidden="true"
      >
        <circle
          cx="22"
          cy="22"
          r={RADIUS}
          fill="none"
          stroke={
            kind === 'failed' ? 'var(--rust-soft)' : kind === 'scoring' ? 'var(--honey-soft)' : 'var(--linen-300)'
          }
          strokeWidth={stroke}
          strokeDasharray={kind === 'waiting' ? '3 4' : undefined}
        />
        {kind === 'scoring' && (
          <circle
            cx="22"
            cy="22"
            r={RADIUS}
            fill="none"
            stroke="var(--honey)"
            strokeWidth={stroke}
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="28 100"
          />
        )}
      </svg>
      {kind === 'waiting' && <HourglassIcon className={cn('relative text-honey-ink', icon)} aria-hidden="true" />}
      {kind === 'failed' && <TriangleAlertIcon className={cn('relative text-rust', icon)} aria-hidden="true" />}
    </span>
  )
}

type ScoreSlotApplication = Pick<Application, 'id' | 'created_at' | 'scoring_status' | 'score' | 'ai_recommendation'>

/** Ids whose scoring this browser has watched: their ring is drawn when the result arrives. */
const watched = new Set<string>()

/**
 * The score of one application in whatever state it is in. While the AI is
 * scoring, an arc circles; when the result arrives the ring draws itself.
 */
export function ScoreSlot({
  application,
  size = 'md',
  revealOnMount = false,
}: {
  application: ScoreSlotApplication
  size?: RingSize
  /** Draw the ring when it first appears (the drawer does this). */
  revealOnMount?: boolean
}) {
  const phase = useScoringPhase(application)
  const status = application.scoring_status
  const state = status === 'done' ? 'done' : status === 'failed' ? 'failed' : (phase ?? 'waiting')

  useEffect(() => {
    if (status === 'pending') {
      watched.add(application.id)
      return
    }
    // Every ring of this application (list, board, drawer) gets its reveal, then it is over.
    const timer = window.setTimeout(() => watched.delete(application.id), 2000)
    return () => window.clearTimeout(timer)
  }, [status, application.id])

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <m.span
        key={state}
        className="inline-flex"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ duration: 0.18 }}
      >
        {state === 'done' ? (
          <ScoreRing
            score={application.score}
            recommendation={application.ai_recommendation}
            size={size}
            reveal={revealOnMount || watched.has(application.id)}
          />
        ) : (
          <RingState kind={state} size={size} />
        )}
      </m.span>
    </AnimatePresence>
  )
}

export function RecommendationChip({
  recommendation,
  className,
}: {
  recommendation: string | null
  className?: string
}) {
  if (!isRecommendation(recommendation)) return null
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-full px-2.5 text-[0.8125rem] font-medium',
        RECOMMENDATION_TONE[recommendation].chip,
        className,
      )}
    >
      {RECOMMENDATION_LABELS[recommendation]}
    </span>
  )
}
