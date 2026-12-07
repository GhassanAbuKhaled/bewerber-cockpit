import { describe, expect, it } from 'vitest'
import { buildTimeline } from './timeline'

const base = {
  created_at: '2026-12-01T09:00:00.000Z',
  updated_at: '2026-12-01T09:00:00.000Z',
  status: 'neu',
  scoring_status: 'pending',
  score: null,
  scored_at: null,
  scored_by: null,
}

describe('buildTimeline', () => {
  it('starts with the receipt and shows a running scoring', () => {
    expect(buildTimeline(base, [])).toEqual([
      { kind: 'received', at: base.created_at },
      { kind: 'scoring-pending' },
    ])
  })

  it('shows a failed scoring', () => {
    const events = buildTimeline({ ...base, scoring_status: 'failed' }, [])
    expect(events.at(-1)).toEqual({ kind: 'scoring-failed' })
  })

  it('orders scoring and contacts by time and tells n8n from demo data', () => {
    const events = buildTimeline(
      {
        ...base,
        scoring_status: 'done',
        score: 82,
        scored_at: '2026-12-01T09:00:12.000Z',
        scored_by: 'n8n',
        updated_at: '2026-12-02T08:00:00.500Z',
        status: 'kontaktiert',
      },
      [
        { id: 'm2', created_at: '2026-12-03T10:00:00.000Z', channel: 'whatsapp', body: 'Zweite Nachricht' },
        { id: 'm1', created_at: '2026-12-02T08:00:00.000Z', channel: 'whatsapp', body: 'Erste Nachricht' },
      ],
    )

    expect(events.map((event) => event.kind)).toEqual(['received', 'scored', 'contact', 'contact', 'status'])
    expect(events[1]).toMatchObject({ score: 82, byN8n: true })
    expect(events[2]).toMatchObject({ id: 'm1' })
    expect(events[3]).toMatchObject({ id: 'm2' })
  })

  it('marks seed scores as not written by n8n', () => {
    const events = buildTimeline(
      { ...base, scoring_status: 'done', score: 70, scored_at: '2026-12-01T09:00:40.000Z', scored_by: 'seed' },
      [],
    )
    expect(events[1]).toMatchObject({ kind: 'scored', byN8n: false })
  })

  it('adds no status entry while the application is new', () => {
    const events = buildTimeline({ ...base, scoring_status: 'failed' }, [])
    expect(events.some((event) => event.kind === 'status')).toBe(false)
  })

  it('dates the status only when the last write was a status change', () => {
    const scored = {
      ...base,
      scoring_status: 'done',
      score: 90,
      scored_at: '2026-12-01T09:00:30.000Z',
      scored_by: 'n8n',
      status: 'gespraech',
    }

    // Changed by hand a day later: the time is known.
    expect(buildTimeline({ ...scored, updated_at: '2026-12-02T12:00:00.000Z' }, []).at(-1)).toEqual({
      kind: 'status',
      status: 'gespraech',
      at: '2026-12-02T12:00:00.000Z',
    })

    // Last write was the scoring itself: the time of the status change is unknown.
    expect(buildTimeline({ ...scored, updated_at: '2026-12-01T09:00:30.100Z' }, []).at(-1)).toEqual({
      kind: 'status',
      status: 'gespraech',
      at: null,
    })

    // Last write was the contact log (it moves "neu" to "kontaktiert" in the same transaction).
    expect(
      buildTimeline({ ...scored, status: 'kontaktiert', updated_at: '2026-12-02T08:00:00.200Z' }, [
        { id: 'm1', created_at: '2026-12-02T08:00:00.000Z', channel: 'whatsapp', body: 'Hallo' },
      ]).at(-1),
    ).toEqual({ kind: 'status', status: 'kontaktiert', at: null })
  })
})
