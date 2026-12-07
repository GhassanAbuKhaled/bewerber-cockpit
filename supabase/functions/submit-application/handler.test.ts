import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONSENT_VERSION } from '../_shared/application-schema.ts'
import type { TriggerResult } from '../_shared/scoring-webhook.ts'
import { handleSubmit, HONEYPOT_FIELD, type NewApplication, type SubmitDeps } from './handler.ts'

const NOW = new Date('2026-12-07T10:00:00.000Z')
const JOB_ID = 'a1000000-0000-4000-8000-000000000001'
const CLIENT_ID = '11111111-1111-4111-8111-111111111111'
const NEW_ID = 'b0000000-0000-4000-8000-0000000000aa'

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    job_id: JOB_ID,
    first_name: 'Anna',
    last_name: 'Becker',
    phone: '0171 3920011',
    email: 'Anna.Becker@example.com',
    job_group: 'pflegefachkraft',
    experience_years: 8,
    has_nursing_exam: true,
    employment_type: 'vollzeit',
    has_drivers_license: true,
    earliest_start: '2027-01-15',
    message: 'Fachweiterbildung Intensivpflege.',
    consent: true,
    [HONEYPOT_FIELD]: '',
    ...overrides,
  }
}

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request('https://example.com/functions/v1/submit-application', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.7', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

/** In-memory stand-ins for the database and n8n. */
function createDeps(overrides: Partial<SubmitDeps> = {}) {
  const inserted: NewApplication[] = []
  const logs: string[] = []
  const deps: SubmitDeps = {
    registerSubmission: vi.fn(async () => true),
    findActiveJob: vi.fn(async (jobId: string) =>
      jobId === JOB_ID ? { id: JOB_ID, client_id: CLIENT_ID } : null,
    ),
    insertApplication: vi.fn(async (application: NewApplication) => {
      inserted.push(application)
      return { id: NEW_ID }
    }),
    triggerScoring: vi.fn(async (): Promise<TriggerResult> => ({ ok: true })),
    hashIp: vi.fn(async (ip: string) => `hash(${ip})`),
    now: () => NOW,
    log: (message) => logs.push(message),
    ...overrides,
  }
  return { deps, inserted, logs }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('submit-application: happy path', () => {
  it('stores the application and answers 201', async () => {
    const { deps, inserted } = createDeps()

    const response = await handleSubmit(post(validBody()), deps)

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ ok: true })
    expect(inserted).toHaveLength(1)
  })

  it('stores it as "neu" with scoring "pending" and the consent timestamp from the server', async () => {
    const { deps, inserted } = createDeps()

    await handleSubmit(post(validBody()), deps)

    expect(inserted[0]).toMatchObject({
      status: 'neu',
      scoring_status: 'pending',
      consent_given_at: NOW.toISOString(),
      consent_version: CONSENT_VERSION,
    })
  })

  it('takes the tenant from the job, not from the request', async () => {
    const { deps, inserted } = createDeps()

    await handleSubmit(post(validBody({ client_id: '22222222-2222-4222-8222-222222222222' })), deps)

    expect(inserted[0].client_id).toBe(CLIENT_ID)
  })

  it('stores normalised data: phone in E.164, e-mail lower-cased', async () => {
    const { deps, inserted } = createDeps()

    await handleSubmit(post(validBody()), deps)

    expect(inserted[0].phone).toBe('+491713920011')
    expect(inserted[0].email).toBe('anna.becker@example.com')
  })

  it('never lets the caller set scoring or workflow fields', async () => {
    const { deps, inserted } = createDeps()

    await handleSubmit(
      post(validBody({ score: 100, status: 'eingestellt', scoring_status: 'done', ai_recommendation: 'einladen' })),
      deps,
    )

    expect(inserted[0]).not.toHaveProperty('score')
    expect(inserted[0]).not.toHaveProperty('ai_recommendation')
    expect(inserted[0]).not.toHaveProperty('consent')
    expect(inserted[0]).not.toHaveProperty(HONEYPOT_FIELD)
    expect(inserted[0].status).toBe('neu')
    expect(inserted[0].scoring_status).toBe('pending')
  })

  it('hands the new application to n8n', async () => {
    const { deps } = createDeps()

    await handleSubmit(post(validBody()), deps)

    expect(deps.triggerScoring).toHaveBeenCalledExactlyOnceWith(NEW_ID)
  })
})

describe('submit-application: fail-safe when n8n is down', () => {
  it.each<[string, TriggerResult]>([
    ['unreachable', { ok: false, reason: 'unreachable', detail: 'fetch failed' }],
    ['rejecting the call', { ok: false, reason: 'rejected', detail: 'HTTP 500' }],
    ['not configured', { ok: false, reason: 'not_configured', detail: 'missing' }],
  ])('still stores the application and answers 201 when n8n is %s', async (_label, result) => {
    const { deps, inserted, logs } = createDeps({ triggerScoring: vi.fn(async () => result) })

    const response = await handleSubmit(post(validBody()), deps)

    expect(response.status).toBe(201)
    expect(inserted).toHaveLength(1)
    expect(inserted[0].scoring_status).toBe('pending')
    expect(logs.join('\n')).toContain('scoring not started')
  })

  it('survives a trigger that throws', async () => {
    const { deps, inserted } = createDeps({
      triggerScoring: vi.fn(async () => {
        throw new Error('boom')
      }),
    })

    const response = await handleSubmit(post(validBody()), deps)

    expect(response.status).toBe(201)
    expect(inserted).toHaveLength(1)
  })
})

describe('submit-application: honeypot', () => {
  it('pretends success but stores nothing when the hidden field is filled', async () => {
    const { deps, inserted } = createDeps()

    const response = await handleSubmit(post(validBody({ [HONEYPOT_FIELD]: 'https://spam.example' })), deps)

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ ok: true })
    expect(inserted).toHaveLength(0)
    expect(deps.registerSubmission).not.toHaveBeenCalled()
    expect(deps.triggerScoring).not.toHaveBeenCalled()
  })

  it('accepts real applicants, who leave the hidden field empty or absent', async () => {
    const { deps, inserted } = createDeps()
    const { [HONEYPOT_FIELD]: _removed, ...withoutField } = validBody()

    await handleSubmit(post(validBody({ [HONEYPOT_FIELD]: '   ' })), deps)
    await handleSubmit(post(withoutField), deps)

    expect(inserted).toHaveLength(2)
  })
})

describe('submit-application: validation', () => {
  it('answers 400 with a German message per broken field', async () => {
    const { deps, inserted } = createDeps()

    const response = await handleSubmit(post(validBody({ phone: 'abc', consent: false })), deps)

    expect(response.status).toBe(400)
    const body = await response.json()
    expect(body.error).toBe('validation_failed')
    expect(Object.keys(body.fields).sort()).toEqual(['consent', 'phone'])
    expect(inserted).toHaveLength(0)
  })

  it('refuses an application without GDPR consent', async () => {
    const { deps, inserted } = createDeps()
    const { consent: _removed, ...withoutConsent } = validBody()

    const response = await handleSubmit(post(withoutConsent), deps)

    expect(response.status).toBe(400)
    expect((await response.json()).fields).toHaveProperty('consent')
    expect(inserted).toHaveLength(0)
  })

  it('does not spend rate limit budget on invalid input', async () => {
    const { deps } = createDeps()

    await handleSubmit(post(validBody({ email: 'not-an-email' })), deps)

    expect(deps.registerSubmission).not.toHaveBeenCalled()
  })

  it.each([
    ['broken JSON', '{"first_name": '],
    ['an empty body', ''],
  ])('answers 400 for %s', async (_label, raw) => {
    const { deps } = createDeps()
    const response = await handleSubmit(post(raw), deps)
    expect(response.status).toBe(400)
  })

  it('answers 413 for an oversized body', async () => {
    const { deps, inserted } = createDeps()
    const response = await handleSubmit(post(validBody({ message: 'x'.repeat(20_000) })), deps)
    expect(response.status).toBe(413)
    expect(inserted).toHaveLength(0)
  })

  it('answers 405 for anything but POST', async () => {
    const { deps } = createDeps()
    const response = await handleSubmit(
      new Request('https://example.com/functions/v1/submit-application', { method: 'GET' }),
      deps,
    )
    expect(response.status).toBe(405)
    expect(response.headers.get('allow')).toBe('POST')
  })
})

describe('submit-application: rate limit', () => {
  it('answers 429 with Retry-After and stores nothing when over the limit', async () => {
    const { deps, inserted } = createDeps({ registerSubmission: vi.fn(async () => false) })

    const response = await handleSubmit(post(validBody()), deps)

    expect(response.status).toBe(429)
    expect(response.headers.get('retry-after')).toBe('600')
    expect((await response.json()).error).toBe('rate_limited')
    expect(inserted).toHaveLength(0)
    expect(deps.triggerScoring).not.toHaveBeenCalled()
  })

  it('counts by hashed IP, never by the raw address', async () => {
    const { deps } = createDeps()

    await handleSubmit(post(validBody(), { 'cf-connecting-ip': '198.51.100.23' }), deps)

    expect(deps.hashIp).toHaveBeenCalledWith('198.51.100.23')
    expect(deps.registerSubmission).toHaveBeenCalledWith('hash(198.51.100.23)')
  })
})

describe('submit-application: rate limit cannot be dodged with a forged header', () => {
  it('keeps counting the real address when the client invents x-forwarded-for entries', async () => {
    const { deps } = createDeps()

    await handleSubmit(post(validBody(), { 'x-forwarded-for': '1.1.1.1, 203.0.113.7' }), deps)
    await handleSubmit(post(validBody(), { 'x-forwarded-for': '2.2.2.2, 203.0.113.7' }), deps)

    expect(deps.registerSubmission).toHaveBeenNthCalledWith(1, 'hash(203.0.113.7)')
    expect(deps.registerSubmission).toHaveBeenNthCalledWith(2, 'hash(203.0.113.7)')
  })
})

describe('submit-application: job lookup and errors', () => {
  it('answers 404 for a job that does not exist or is closed', async () => {
    const { deps, inserted } = createDeps()

    const response = await handleSubmit(
      post(validBody({ job_id: 'a1000000-0000-4000-8000-00000000ffff' })),
      deps,
    )

    expect(response.status).toBe(404)
    expect((await response.json()).error).toBe('job_not_found')
    expect(inserted).toHaveLength(0)
  })

  it('answers 500 without leaking details when the database fails', async () => {
    const { deps, logs } = createDeps({
      insertApplication: vi.fn(async () => {
        throw new Error('connection refused to db.internal:5432')
      }),
    })

    const response = await handleSubmit(post(validBody()), deps)

    expect(response.status).toBe(500)
    const text = JSON.stringify(await response.json())
    expect(text).toContain('server_error')
    expect(text).not.toContain('db.internal')
    expect(logs.join('\n')).toContain('connection refused')
    expect(deps.triggerScoring).not.toHaveBeenCalled()
  })

  it('never writes applicant data to the log', async () => {
    const { deps, logs } = createDeps({
      triggerScoring: vi.fn(async (): Promise<TriggerResult> => ({ ok: false, reason: 'unreachable', detail: 'x' })),
    })

    await handleSubmit(post(validBody()), deps)

    const all = logs.join('\n')
    for (const secret of ['Anna', 'Becker', '3920011', 'anna.becker@example.com']) {
      expect(all).not.toContain(secret)
    }
  })
})
