import { describe, expect, it, vi } from 'vitest'
import type { TriggerResult } from '../_shared/scoring-webhook.ts'
import { handleRescore, type RescoreDeps, type ScoringStatus } from './handler.ts'

const OWN_ID = 'b0000000-0000-4000-8000-000000000001'
const FOREIGN_ID = 'b0000000-0000-4000-8000-000000000011'

function post(body: unknown): Request {
  return new Request('https://example.com/functions/v1/rescore-application', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

/**
 * `findOwnApplication` stands in for the RLS-scoped query: it only knows the
 * caller's own application, like the database would.
 */
function createDeps(previous: ScoringStatus = 'done', overrides: Partial<RescoreDeps> = {}) {
  const statusWrites: Array<[string, ScoringStatus]> = []
  const logs: string[] = []
  const deps: RescoreDeps = {
    registerRescore: vi.fn(async () => true),
    findOwnApplication: vi.fn(async (id: string) =>
      id === OWN_ID ? { id: OWN_ID, scoring_status: previous } : null,
    ),
    setScoringStatus: vi.fn(async (id: string, status: ScoringStatus) => {
      statusWrites.push([id, status])
    }),
    triggerScoring: vi.fn(async (): Promise<TriggerResult> => ({ ok: true })),
    log: (message) => logs.push(message),
    ...overrides,
  }
  return { deps, statusWrites, logs }
}

const unreachable = vi.fn(
  async (): Promise<TriggerResult> => ({ ok: false, reason: 'unreachable', detail: 'fetch failed' }),
)

describe('rescore-application', () => {
  it('marks the application as pending, then starts the scoring', async () => {
    const { deps, statusWrites } = createDeps()

    const response = await handleRescore(post({ application_id: OWN_ID }), deps)

    expect(response.status).toBe(202)
    expect(await response.json()).toEqual({ ok: true })
    expect(statusWrites).toEqual([[OWN_ID, 'pending']])
    expect(deps.triggerScoring).toHaveBeenCalledExactlyOnceWith(OWN_ID)
  })

  it('writes "pending" before it calls n8n', async () => {
    const order: string[] = []
    const { deps } = createDeps('done', {
      setScoringStatus: vi.fn(async () => {
        order.push('status')
      }),
      triggerScoring: vi.fn(async (): Promise<TriggerResult> => {
        order.push('trigger')
        return { ok: true }
      }),
    })

    await handleRescore(post({ application_id: OWN_ID }), deps)

    expect(order).toEqual(['status', 'trigger'])
  })

  it('answers 404 for an application of another client and touches nothing', async () => {
    const { deps, statusWrites } = createDeps()

    const response = await handleRescore(post({ application_id: FOREIGN_ID }), deps)

    expect(response.status).toBe(404)
    expect(statusWrites).toEqual([])
    expect(deps.triggerScoring).not.toHaveBeenCalled()
  })

  it('answers 429 and starts nothing when the user is over the rate limit', async () => {
    const { deps, statusWrites } = createDeps('done', { registerRescore: vi.fn(async () => false) })

    const response = await handleRescore(post({ application_id: OWN_ID }), deps)

    expect(response.status).toBe(429)
    expect(response.headers.get('retry-after')).toBe('600')
    expect(statusWrites).toEqual([])
    expect(deps.triggerScoring).not.toHaveBeenCalled()
  })

  it('does not spend rate limit budget on foreign or malformed requests', async () => {
    const { deps } = createDeps()

    await handleRescore(post({ application_id: FOREIGN_ID }), deps)
    await handleRescore(post({ application_id: 'nope' }), deps)

    expect(deps.registerRescore).not.toHaveBeenCalled()
  })

  it.each([
    ['a missing id', {}],
    ['an id that is not a UUID', { application_id: '1; drop table applications' }],
    ['broken JSON', '{'],
  ])('answers 400 for %s', async (_label, body) => {
    const { deps } = createDeps()

    const response = await handleRescore(post(body), deps)

    expect(response.status).toBe(400)
    expect(deps.findOwnApplication).not.toHaveBeenCalled()
  })

  it('answers 405 for anything but POST', async () => {
    const { deps } = createDeps()
    const response = await handleRescore(
      new Request('https://example.com/functions/v1/rescore-application', { method: 'GET' }),
      deps,
    )
    expect(response.status).toBe(405)
  })

  describe('when n8n is not reachable', () => {
    it('keeps the previous result of an already scored application', async () => {
      const { deps, statusWrites } = createDeps('done', { triggerScoring: unreachable })

      const response = await handleRescore(post({ application_id: OWN_ID }), deps)

      expect(response.status).toBe(503)
      expect((await response.json()).error).toBe('scoring_unavailable')
      expect(statusWrites).toEqual([
        [OWN_ID, 'pending'],
        [OWN_ID, 'done'],
      ])
    })

    it('puts a failed application back to "failed"', async () => {
      const { deps, statusWrites } = createDeps('failed', { triggerScoring: unreachable })

      await handleRescore(post({ application_id: OWN_ID }), deps)

      expect(statusWrites.at(-1)).toEqual([OWN_ID, 'failed'])
    })

    it('leaves a pending application pending', async () => {
      const { deps, statusWrites } = createDeps('pending', { triggerScoring: unreachable })

      const response = await handleRescore(post({ application_id: OWN_ID }), deps)

      expect(response.status).toBe(503)
      expect(statusWrites).toEqual([[OWN_ID, 'pending']])
    })

    it('treats a throwing trigger like an unreachable one', async () => {
      const { deps, statusWrites } = createDeps('done', {
        triggerScoring: vi.fn(async () => {
          throw new Error('boom')
        }),
      })

      const response = await handleRescore(post({ application_id: OWN_ID }), deps)

      expect(response.status).toBe(503)
      expect(statusWrites.at(-1)).toEqual([OWN_ID, 'done'])
    })
  })

  it('answers 500 without leaking details when the database fails', async () => {
    const { deps, logs } = createDeps('done', {
      findOwnApplication: vi.fn(async () => {
        throw new Error('connection refused to db.internal:5432')
      }),
    })

    const response = await handleRescore(post({ application_id: OWN_ID }), deps)

    expect(response.status).toBe(500)
    expect(JSON.stringify(await response.json())).not.toContain('db.internal')
    expect(logs.join('\n')).toContain('connection refused')
  })
})
