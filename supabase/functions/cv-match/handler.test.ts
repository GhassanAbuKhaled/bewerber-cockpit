import { describe, expect, it, vi } from 'vitest'
import {
  corsHeaders,
  DbError,
  failureCode,
  handleCvMatch,
  isAllowedOrigin,
  LIMITS,
  MESSAGES,
  modalClient,
  secondsUntilBerlinMidnight,
  withCvMatchCors,
  type CvMatchDeps,
  type LogEntry,
  type ModalReply,
} from './handler.ts'

const CV = 'MARKER-CV Senior DevOps engineer, 8 years Linux, Kubernetes, Terraform.'
const TITLE = 'MARKER-TITLE DevOps Engineer (m/w/d)'
const JOB = 'MARKER-JOB We are looking for a DevOps engineer with Kubernetes experience.'
const ANSWER = {
  score: 86,
  fit: 'good',
  matching_skills: ['Linux', 'Kubernetes'],
  missing_skills: ['Rust'],
  experience: 'About 8 years of DevOps work.',
  german: { needed: 'B2 required', cv_has: 'C2', ok: true },
  english: { needed: 'B2 required', cv_has: 'C1', ok: true },
  tip: 'Your DevOps background fits this role well.',
}

function matchBody(overrides: Record<string, unknown> = {}) {
  return { action: 'match', cv_text: CV, job_title: TITLE, job_description: JOB, ...overrides }
}

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request('https://example.com/functions/v1/cv-match', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

const ok = (body: unknown = ANSWER, status = 200): ModalReply => ({
  kind: 'reply',
  status,
  body,
  requestId: 'abc123def456',
  ms: 7000,
})

/** In-memory stand-ins for the database and Modal. */
function createDeps(overrides: Partial<CvMatchDeps> = {}) {
  const logs: LogEntry[] = []
  const deps: CvMatchDeps = {
    visitorBucket: vi.fn(async () => `ip:${'a'.repeat(64)}`),
    takeCheck: vi.fn(async () => 'ok' as const),
    refundCheck: vi.fn(async () => {}),
    warmupDue: vi.fn(async () => 'ok' as const),
    modal: vi.fn(async () => ok()),
    now: () => Date.parse('2026-12-16T10:00:00Z'),
    log: (entry) => logs.push(entry),
    ...overrides,
  }
  return { deps, logs }
}

async function bodyOf(response: Response) {
  return (await response.json()) as Record<string, unknown>
}

describe('match', () => {
  it('passes the Modal answer through unchanged', async () => {
    const { deps } = createDeps()
    const response = await handleCvMatch(post(matchBody()), deps)
    expect(response.status).toBe(200)
    expect(await bodyOf(response)).toEqual(ANSWER)
    expect(response.headers.get('X-Request-Id')).toBe('abc123def456')
    expect(deps.modal).toHaveBeenCalledWith(
      '/match',
      { cv_text: CV, job_title: TITLE, job_description: JOB },
      LIMITS.matchTimeoutMs,
    )
    expect(deps.refundCheck).not.toHaveBeenCalled()
  })

  it('keeps a warning from Modal', async () => {
    const { deps } = createDeps({ modal: vi.fn(async () => ok({ ...ANSWER, warning: 'Long input' })) })
    const response = await handleCvMatch(post(matchBody()), deps)
    expect((await bodyOf(response)).warning).toBe('Long input')
  })

  it('refuses missing or empty fields before counting', async () => {
    const { deps } = createDeps()
    const response = await handleCvMatch(post(matchBody({ cv_text: '   ', job_title: 7 })), deps)
    expect(response.status).toBe(422)
    expect(await bodyOf(response)).toMatchObject({
      error: 'missing_fields',
      message: MESSAGES.missing_fields,
      fields: ['cv_text', 'job_title'],
    })
    expect(deps.takeCheck).not.toHaveBeenCalled()
    expect(deps.modal).not.toHaveBeenCalled()
  })

  it('refuses a too long CV before counting', async () => {
    const { deps } = createDeps()
    const response = await handleCvMatch(post(matchBody({ cv_text: 'x'.repeat(15_001) })), deps)
    expect(response.status).toBe(413)
    expect(await bodyOf(response)).toMatchObject({ error: 'too_long', fields: ['cv_text'] })
    expect(deps.takeCheck).not.toHaveBeenCalled()
    expect(deps.modal).not.toHaveBeenCalled()
  })

  it('refuses texts that are too long together', async () => {
    const { deps } = createDeps()
    const response = await handleCvMatch(
      post(matchBody({ cv_text: 'x'.repeat(14_000), job_description: 'y'.repeat(14_001) })),
      deps,
    )
    expect(response.status).toBe(413)
    expect(await bodyOf(response)).toMatchObject({ error: 'too_long', fields: [] })
  })

  it('accepts texts exactly at the limits', async () => {
    const { deps } = createDeps()
    const response = await handleCvMatch(
      post(matchBody({ cv_text: 'x'.repeat(14_000), job_title: 't'.repeat(300), job_description: 'y'.repeat(13_700) })),
      deps,
    )
    expect(response.status).toBe(200)
  })

  it('refuses a body over 200 KB', async () => {
    const { deps } = createDeps()
    const response = await handleCvMatch(post(matchBody({ cv_text: 'x'.repeat(LIMITS.maxBodyBytes) })), deps)
    expect(response.status).toBe(413)
    expect((await bodyOf(response)).error).toBe('too_long')
  })

  /**
   * A body of `total` bytes in 10 KB chunks, counting what the handler reads.
   * Hosted Supabase sometimes never delivers an answer that is sent while the
   * request body is still unread (seen 2026-12-16: 4 of 8 such requests hung),
   * so an oversized body must be read to the end before the 413.
   */
  function streamed(total: number, declareLength: boolean) {
    const chunk = new Uint8Array(10_000).fill(120) // "x"
    const read = { bytes: 0 }
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (read.bytes >= total) return controller.close()
        read.bytes += chunk.byteLength
        controller.enqueue(chunk)
      },
    })
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (declareLength) headers['content-length'] = String(total)
    const req = new Request('https://example.com/functions/v1/cv-match', {
      method: 'POST',
      headers,
      body,
      duplex: 'half',
    } as RequestInit)
    return { req, read }
  }

  it.each([
    ['with Content-Length', true],
    ['without Content-Length', false],
  ])('reads an oversized body to the end before answering 413 (%s)', async (_name, declareLength) => {
    const { deps } = createDeps()
    const { req, read } = streamed(250_000, declareLength)
    const response = await handleCvMatch(req, deps)
    expect(response.status).toBe(413)
    expect((await bodyOf(response)).error).toBe('too_long')
    expect(read.bytes).toBe(250_000)
    expect(deps.takeCheck).not.toHaveBeenCalled()
  })

  it('stops reading a body over 1 MB', async () => {
    const { deps } = createDeps()
    const { req, read } = streamed(5_000_000, false)
    const response = await handleCvMatch(req, deps)
    expect(response.status).toBe(413)
    expect(read.bytes).toBeLessThanOrEqual(LIMITS.maxDrainBytes + 20_000)
  })

  it.each([
    ['limit_ip', MESSAGES.limit_ip],
    ['limit_total', MESSAGES.limit_total],
  ] as const)('answers %s with 429 and Retry-After, without calling Modal', async (limit, message) => {
    const { deps } = createDeps({ takeCheck: vi.fn(async () => limit) })
    const response = await handleCvMatch(post(matchBody()), deps)
    expect(response.status).toBe(429)
    expect(await bodyOf(response)).toEqual({ error: limit, message })
    expect(Number(response.headers.get('Retry-After'))).toBeGreaterThan(0)
    expect(deps.modal).not.toHaveBeenCalled()
  })

  it.each([
    ['Modal timeout', { kind: 'timeout', ms: 140_000 } as ModalReply, 503, 'waking_up'],
    ['network error', { kind: 'network', ms: 10, errorName: 'TypeError' } as ModalReply, 503, 'waking_up'],
    ['Modal 503', ok({ error: 'not available' }, 503), 503, 'waking_up'],
    ['Modal 504', ok({ error: 'did not start' }, 504), 503, 'waking_up'],
    ['Modal 502', ok({ error: 'no valid JSON' }, 502), 502, 'bad_answer'],
    ['200 that is not an object', ok('not json', 200), 502, 'bad_answer'],
    ['Modal 401 (wrong key)', ok({ error: 'key' }, 401), 503, 'unavailable'],
    ['Modal 500', ok({ error: 'x' }, 500), 500, 'internal'],
    ['not configured', { kind: 'not_configured', ms: 0 } as ModalReply, 503, 'unavailable'],
  ])('%s: friendly error, and the check is given back', async (_name, reply, status, code) => {
    const { deps } = createDeps({ modal: vi.fn(async () => reply) })
    const response = await handleCvMatch(post(matchBody()), deps)
    expect(response.status).toBe(status)
    expect(await bodyOf(response)).toMatchObject({ error: code, message: MESSAGES[code as keyof typeof MESSAGES] })
    expect(deps.refundCheck).toHaveBeenCalledWith(`ip:${'a'.repeat(64)}`)
  })

  it('says "waking up" with Retry-After 60', async () => {
    const { deps } = createDeps({ modal: vi.fn(async () => ({ kind: 'timeout', ms: 140_000 }) as ModalReply) })
    const response = await handleCvMatch(post(matchBody()), deps)
    expect(response.headers.get('Retry-After')).toBe('60')
  })

  it('Modal 413 (too many tokens): too_long with the token numbers, check given back', async () => {
    const reply = ok(
      { error: 'Please shorten the CV or the job ad.', prompt_tokens: 9594, max_prompt_tokens: 7500 },
      413,
    )
    const { deps } = createDeps({ modal: vi.fn(async () => reply) })
    const response = await handleCvMatch(post(matchBody()), deps)
    expect(response.status).toBe(413)
    expect(await bodyOf(response)).toEqual({
      error: 'too_long',
      message: MESSAGES.too_long,
      prompt_tokens: 9594,
      max_prompt_tokens: 7500,
    })
    expect(deps.refundCheck).toHaveBeenCalled()
  })

  it('still answers when the refund fails', async () => {
    const { deps, logs } = createDeps({
      modal: vi.fn(async () => ({ kind: 'timeout', ms: 140_000 }) as ModalReply),
      refundCheck: vi.fn(async () => {
        throw new DbError('cv_match_refund: 57014')
      }),
    })
    const response = await handleCvMatch(post(matchBody()), deps)
    expect(response.status).toBe(503)
    expect(logs[0].refund_error).toBe('cv_match_refund: 57014')
  })

  it('a database error is a 500 and logs only the function and code', async () => {
    const { deps, logs } = createDeps({
      takeCheck: vi.fn(async () => {
        throw new DbError('cv_match_take: PGRST202')
      }),
    })
    const response = await handleCvMatch(post(matchBody()), deps)
    expect(response.status).toBe(500)
    expect((await bodyOf(response)).error).toBe('internal')
    expect(logs[0]).toMatchObject({ error: 'cv_match_take: PGRST202', code: 'internal', status: 500 })
  })

  it('an unexpected error logs only its type, never its message', async () => {
    const { deps, logs } = createDeps({
      visitorBucket: vi.fn(async () => {
        throw new TypeError(`something about ${CV}`)
      }),
    })
    const response = await handleCvMatch(post(matchBody()), deps)
    expect(response.status).toBe(500)
    expect(logs[0].error).toBe('TypeError')
  })
})

describe('logging', () => {
  it('logs one line with lengths and times, never a text', async () => {
    const { deps, logs } = createDeps()
    await handleCvMatch(post(matchBody()), deps)
    await handleCvMatch(post(matchBody({ cv_text: 'x'.repeat(20_000) })), deps)
    await handleCvMatch(post(matchBody()), { ...deps, modal: vi.fn(async () => ok('MARKER-ANSWER', 502)) })
    expect(logs).toHaveLength(3)
    expect(logs[0]).toMatchObject({
      action: 'match',
      status: 200,
      cv_chars: CV.length,
      title_chars: TITLE.length,
      job_chars: JOB.length,
      modal: 200,
      modal_ms: 7000,
      request_id: 'abc123def456',
    })
    const all = JSON.stringify(logs)
    expect(all).not.toContain('MARKER')
    expect(all).not.toContain('ip:')
    expect(all).not.toContain('Kubernetes')
  })
})

describe('warmup', () => {
  it('calls Modal /warmup when due', async () => {
    const { deps, logs } = createDeps({ modal: vi.fn(async () => ok({ status: 'warming' }, 202)) })
    const response = await handleCvMatch(post({ action: 'warmup' }), deps)
    expect(response.status).toBe(200)
    expect(await bodyOf(response)).toEqual({ status: 'warming' })
    expect(deps.modal).toHaveBeenCalledWith('/warmup', {}, LIMITS.warmupTimeoutMs)
    expect(logs[0]).toMatchObject({ action: 'warmup', warmup: 'ok', modal: 202 })
    expect(deps.takeCheck).not.toHaveBeenCalled()
  })

  it.each(['recent', 'limit_warmup', 'limit_total'] as const)('skips Modal when %s', async (due) => {
    const { deps } = createDeps({ warmupDue: vi.fn(async () => due) })
    const response = await handleCvMatch(post({ action: 'warmup' }), deps)
    expect(response.status).toBe(200)
    expect(await bodyOf(response)).toEqual({ status: 'skipped', reason: due })
    expect(deps.modal).not.toHaveBeenCalled()
  })

  it('reports a failed wake-up', async () => {
    const { deps } = createDeps({ modal: vi.fn(async () => ({ kind: 'timeout', ms: 25_000 }) as ModalReply) })
    const response = await handleCvMatch(post({ action: 'warmup' }), deps)
    expect(response.status).toBe(502)
    expect((await bodyOf(response)).error).toBe('warmup_failed')
  })
})

describe('request shape', () => {
  it('only POST', async () => {
    const { deps } = createDeps()
    const response = await handleCvMatch(new Request('https://example.com/', { method: 'GET' }), deps)
    expect(response.status).toBe(405)
  })

  it('invalid JSON', async () => {
    const { deps } = createDeps()
    const response = await handleCvMatch(post('{not json'), deps)
    expect(response.status).toBe(400)
    expect((await bodyOf(response)).error).toBe('invalid_request')
  })

  it('unknown action', async () => {
    const { deps, logs } = createDeps()
    const response = await handleCvMatch(post({ action: 'MARKER-other' }), deps)
    expect(response.status).toBe(400)
    expect(logs[0].action).toBeNull()
  })
})

describe('failureCode', () => {
  it('maps unknown statuses to internal', () => {
    expect(failureCode(ok({}, 418))).toBe('internal')
  })
})

describe('CORS', () => {
  it.each([
    ['https://ghassanabukhaled.github.io', true],
    ['http://localhost:5173', true],
    ['http://localhost', true],
    ['http://127.0.0.1:8000', true],
    ['https://ghassanabukhaled.github.io.evil.example', false],
    ['https://evil.github.io', false],
    ['http://localhost.evil.example', false],
    ['https://localhost:5173', false],
    ['null', false],
  ])('%s allowed: %s', (origin, allowed) => {
    expect(isAllowedOrigin(origin)).toBe(allowed)
  })

  const inner = vi.fn(async () => new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }))

  it('answers the preflight of an allowed origin', async () => {
    const handler = withCvMatchCors(inner, () => {})
    const response = await handler(
      new Request('https://example.com/', { method: 'OPTIONS', headers: { Origin: 'http://localhost:5173' } }),
    )
    expect(response.status).toBe(204)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
    expect(response.headers.get('Access-Control-Allow-Headers')).toContain('apikey')
    expect(response.headers.get('Access-Control-Allow-Methods')).toBe('POST, OPTIONS')
  })

  it('refuses another website before the handler runs', async () => {
    inner.mockClear()
    const logs: LogEntry[] = []
    const handler = withCvMatchCors(inner, (entry) => logs.push(entry))
    const response = await handler(
      new Request('https://example.com/', { method: 'POST', headers: { Origin: 'https://evil.example' } }),
    )
    expect(response.status).toBe(403)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull()
    expect(inner).not.toHaveBeenCalled()
    expect(logs).toEqual([{ action: null, code: 'origin_not_allowed', status: 403 }])
  })

  it('adds the headers to the answer for the Pages origin; none without Origin', async () => {
    const handler = withCvMatchCors(inner, () => {})
    const pages = await handler(
      new Request('https://example.com/', {
        method: 'POST',
        headers: { Origin: 'https://ghassanabukhaled.github.io' },
      }),
    )
    expect(pages.headers.get('Access-Control-Allow-Origin')).toBe('https://ghassanabukhaled.github.io')
    expect(pages.headers.get('Access-Control-Expose-Headers')).toBe('Retry-After, X-Request-Id')
    const noOrigin = await handler(new Request('https://example.com/', { method: 'POST' }))
    expect(noOrigin.status).toBe(200)
    expect(noOrigin.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })

  it('never sends a wildcard', () => {
    expect(corsHeaders(null)['Access-Control-Allow-Origin']).toBeUndefined()
  })
})

describe('modalClient', () => {
  it('sends the key as Bearer and returns status, body and request id', async () => {
    const fetchImpl = vi.fn(
      async () => new Response(JSON.stringify(ANSWER), { status: 200, headers: { 'x-request-id': 'abc123def456' } }),
    ) as unknown as typeof fetch
    const call = modalClient({ url: 'https://x.modal.run/', key: ' secret ' }, fetchImpl)
    const reply = await call('/match', { cv_text: 'a' }, 1000)
    expect(reply).toMatchObject({ kind: 'reply', status: 200, body: ANSWER, requestId: 'abc123def456' })
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(url).toBe('https://x.modal.run/match')
    expect(init.headers.Authorization).toBe('Bearer secret')
    expect(init.method).toBe('POST')
  })

  it('a timeout is a result, not an exception', async () => {
    const fetchImpl = ((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
      })) as unknown as typeof fetch
    const reply = await modalClient({ url: 'https://x.modal.run', key: 'k' }, fetchImpl)('/match', {}, 20)
    expect(reply.kind).toBe('timeout')
  })

  it('a network error is a result, not an exception', async () => {
    const fetchImpl = (async () => {
      throw new TypeError('fetch failed')
    }) as unknown as typeof fetch
    const reply = await modalClient({ url: 'https://x.modal.run', key: 'k' }, fetchImpl)('/match', {}, 1000)
    expect(reply).toMatchObject({ kind: 'network', errorName: 'TypeError' })
  })

  it('without URL or key it does not call anything', async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch
    const reply = await modalClient({ url: '', key: 'k' }, fetchImpl)('/match', {}, 1000)
    expect(reply.kind).toBe('not_configured')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('drops a request id that is not plain hex', async () => {
    const fetchImpl = (async () =>
      new Response('{}', { status: 200, headers: { 'x-request-id': '<script>' } })) as unknown as typeof fetch
    const reply = await modalClient({ url: 'https://x.modal.run', key: 'k' }, fetchImpl)('/match', {}, 1000)
    expect(reply.kind === 'reply' && reply.requestId).toBeNull()
  })
})

describe('secondsUntilBerlinMidnight', () => {
  it('counts to midnight in Berlin, not UTC', () => {
    // 22:00 UTC in December = 23:00 in Berlin: one hour left
    expect(secondsUntilBerlinMidnight(Date.parse('2026-12-16T22:00:00Z'))).toBe(3600)
    // 10:00 UTC in July = 12:00 in Berlin (summer time): 12 hours left
    expect(secondsUntilBerlinMidnight(Date.parse('2026-07-01T10:00:00Z'))).toBe(43_200)
  })
})
