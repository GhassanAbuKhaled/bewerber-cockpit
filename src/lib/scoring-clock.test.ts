import { describe, expect, it } from 'vitest'
import {
  markScoringStarted,
  remainingPatience,
  SCORING_PATIENCE_MS,
  scoringPhase,
  scoringStartedAt,
} from './scoring-clock'

describe('scoring clock', () => {
  it('shows "scoring" for 20 seconds, then "waiting"', () => {
    const start = 1_000_000
    expect(scoringPhase(start, start)).toBe('scoring')
    expect(scoringPhase(start, start + SCORING_PATIENCE_MS - 1)).toBe('scoring')
    expect(scoringPhase(start, start + SCORING_PATIENCE_MS)).toBe('waiting')
  })

  it('reports the time left and never goes below zero', () => {
    const start = 1_000_000
    expect(remainingPatience(start, start + 5_000)).toBe(15_000)
    expect(remainingPatience(start, start + 60_000)).toBe(0)
  })

  it('starts at the time of receipt unless this browser saw a later start', () => {
    const createdAt = '2026-12-07T10:00:00.000Z'
    expect(scoringStartedAt('unknown-id', createdAt)).toBe(Date.parse(createdAt))

    markScoringStarted('rescored-id', 42)
    expect(scoringStartedAt('rescored-id', createdAt)).toBe(42)
  })
})
