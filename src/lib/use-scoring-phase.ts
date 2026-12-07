import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Application } from './queries'
import {
  markScoringStarted,
  remainingPatience,
  scoringStartedAt,
  subscribeScoringClock,
  type ScoringPhase,
} from './scoring-clock'

/**
 * "scoring" for the first 20 seconds of a pending scoring, then "waiting".
 * Null when the application is not pending.
 */
export function useScoringPhase(
  application: Pick<Application, 'id' | 'created_at' | 'scoring_status'>,
): ScoringPhase | null {
  const pending = application.scoring_status === 'pending'
  const start = useSyncExternalStore(subscribeScoringClock, () =>
    scoringStartedAt(application.id, application.created_at),
  )
  // The start whose patience has run out. A new start (rescore) makes it stale again.
  const [expiredStart, setExpiredStart] = useState<number | null>(() =>
    remainingPatience(start, Date.now()) === 0 ? start : null,
  )

  useEffect(() => {
    if (!pending) return
    const timer = window.setTimeout(() => setExpiredStart(start), remainingPatience(start, Date.now()))
    return () => window.clearTimeout(timer)
  }, [pending, start])

  if (!pending) return null
  return expiredStart === start ? 'waiting' : 'scoring'
}

/**
 * Notes which applications arrive while the page is open and starts their
 * scoring clock at that moment, so the 20 seconds do not depend on the
 * clocks of browser and server agreeing.
 */
export function useArrivalClock<T extends Pick<Application, 'id' | 'scoring_status'>>(
  applications: readonly T[] | undefined,
  /** Called once per arrival, e.g. to announce it. */
  onArrival?: (application: T) => void,
) {
  const known = useRef<Set<string> | null>(null)
  const announce = useRef(onArrival)
  useLayoutEffect(() => {
    announce.current = onArrival
  })

  useLayoutEffect(() => {
    if (!applications) return
    if (known.current === null) {
      known.current = new Set(applications.map((application) => application.id))
      return
    }
    for (const application of applications) {
      if (known.current.has(application.id)) continue
      known.current.add(application.id)
      if (application.scoring_status === 'pending') markScoringStarted(application.id)
      announce.current?.(application)
    }
  }, [applications])
}
