/**
 * How long the cockpit shows "KI bewertet …" before it calmly switches to
 * "Bewertung ausstehend". n8n usually answers within a few seconds; when it is
 * offline the application is still saved and can be scored later.
 */
export const SCORING_PATIENCE_MS = 20_000

export type ScoringPhase = 'scoring' | 'waiting'

/**
 * When this browser saw a scoring start: a row that arrived live, or a click
 * on "Erneut bewerten". Kept in memory only.
 */
const startedAt = new Map<string, number>()
const listeners = new Set<() => void>()

export function markScoringStarted(applicationId: string, at: number = Date.now()): void {
  startedAt.set(applicationId, at)
  for (const listener of listeners) listener()
}

/** For useSyncExternalStore: rows re-render when a start is recorded. */
export function subscribeScoringClock(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Start of the current scoring: the moment we saw it start, else the time the application was received. */
export function scoringStartedAt(applicationId: string, createdAt: string): number {
  return startedAt.get(applicationId) ?? Date.parse(createdAt)
}

export function scoringPhase(startedAtMs: number, now: number): ScoringPhase {
  return now - startedAtMs < SCORING_PATIENCE_MS ? 'scoring' : 'waiting'
}

/** Milliseconds until "scoring" turns into "waiting"; 0 when it already has. */
export function remainingPatience(startedAtMs: number, now: number): number {
  return Math.max(0, startedAtMs + SCORING_PATIENCE_MS - now)
}
