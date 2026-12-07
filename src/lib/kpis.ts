/** The four numbers at the top of the cockpit, computed from what the user may see anyway (RLS). */
import type { Application } from './queries'

export interface Kpis {
  /** Applications received today (local calendar day). */
  newToday: number
  /** Mean of all finished scores, rounded. Null while nothing is scored. */
  averageScore: number | null
  scoredCount: number
  /** Still in the pipeline: neu, kontaktiert or gespraech. */
  open: number
  total: number
}

const OPEN_STATUSES = new Set(['neu', 'kontaktiert', 'gespraech'])

export function startOfLocalDay(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

export function computeKpis(
  applications: ReadonlyArray<Pick<Application, 'created_at' | 'status' | 'score' | 'scoring_status'>>,
  now: Date = new Date(),
): Kpis {
  const dayStart = startOfLocalDay(now).getTime()
  let newToday = 0
  let open = 0
  let scoreSum = 0
  let scoredCount = 0

  for (const application of applications) {
    if (Date.parse(application.created_at) >= dayStart) newToday += 1
    if (OPEN_STATUSES.has(application.status)) open += 1
    if (application.scoring_status === 'done' && application.score !== null) {
      scoreSum += application.score
      scoredCount += 1
    }
  }

  return {
    newToday,
    averageScore: scoredCount === 0 ? null : Math.round(scoreSum / scoredCount),
    scoredCount,
    open,
    total: applications.length,
  }
}
