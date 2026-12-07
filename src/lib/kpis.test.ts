import { describe, expect, it } from 'vitest'
import { computeKpis } from './kpis'

const NOW = new Date(2026, 11, 7, 14, 30)

function application(overrides: Partial<Parameters<typeof computeKpis>[0][number]> = {}) {
  return {
    created_at: new Date(2026, 11, 1, 9, 0).toISOString(),
    status: 'neu',
    score: 80,
    scoring_status: 'done',
    ...overrides,
  }
}

describe('computeKpis', () => {
  it('returns zeros and no average for an empty list', () => {
    expect(computeKpis([], NOW)).toEqual({ newToday: 0, averageScore: null, scoredCount: 0, open: 0, total: 0 })
  })

  it('counts applications received since local midnight', () => {
    const kpis = computeKpis(
      [
        application({ created_at: new Date(2026, 11, 7, 0, 0, 1).toISOString() }),
        application({ created_at: new Date(2026, 11, 7, 14, 29).toISOString() }),
        application({ created_at: new Date(2026, 11, 6, 23, 59, 59).toISOString() }),
      ],
      NOW,
    )
    expect(kpis.newToday).toBe(2)
  })

  it('averages only finished scores', () => {
    const kpis = computeKpis(
      [
        application({ score: 90 }),
        application({ score: 61 }),
        application({ score: null, scoring_status: 'pending' }),
        application({ score: null, scoring_status: 'failed' }),
      ],
      NOW,
    )
    expect(kpis.averageScore).toBe(76)
    expect(kpis.scoredCount).toBe(2)
  })

  it('counts neu, kontaktiert and gespraech as open', () => {
    const kpis = computeKpis(
      ['neu', 'kontaktiert', 'gespraech', 'eingestellt', 'abgesagt'].map((status) => application({ status })),
      NOW,
    )
    expect(kpis.open).toBe(3)
    expect(kpis.total).toBe(5)
  })
})
