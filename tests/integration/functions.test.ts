import type { SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { adminClient, anonClient, createApplication, DEMO, localStack, userClient } from './local-stack.ts'

/**
 * End-to-end tests of the Edge Functions against the local stack
 * (`supabase start` + `supabase functions serve`).
 *
 * n8n does not have to run: when it is down, the tests cover the fail-safe
 * path, which is the more important one.
 */

const TEST_EMAIL = 'e2e.kurzbewerbung@example.com'

let admin: SupabaseClient
let anon: SupabaseClient
let klinik: SupabaseClient

function validBody(overrides: Record<string, unknown> = {}) {
  const start = new Date()
  start.setDate(start.getDate() + 30)
  return {
    job_id: DEMO.klinik.jobId,
    first_name: 'Ende',
    last_name: 'Zuende',
    phone: '0171 39 200 55',
    email: TEST_EMAIL,
    job_group: 'pflegefachkraft',
    experience_years: 4,
    has_nursing_exam: true,
    employment_type: 'teilzeit',
    has_drivers_license: false,
    earliest_start: start.toISOString().slice(0, 10),
    message: 'E2E-Test',
    consent: true,
    website: '',
    ...overrides,
  }
}

async function storedApplications() {
  const { data, error } = await admin.from('applications').select('*').eq('email', TEST_EMAIL)
  if (error) throw error
  return data
}

/** Status and parsed body of a functions.invoke() call, success or error. */
async function invoke(client: SupabaseClient, name: string, body: unknown) {
  const { data, error, response } = await client.functions.invoke(name, { body: body as object })
  if (!error) return { status: response?.status ?? 200, body: data }
  const failed = (error as { context?: Response }).context
  return { status: failed?.status ?? 0, body: failed ? await failed.json().catch(() => null) : null }
}

beforeAll(async () => {
  admin = adminClient()
  anon = anonClient()
  klinik = await userClient(DEMO.klinik.email, DEMO.klinik.password)
})

beforeEach(async () => {
  // Each test starts with an empty rate limit window and no leftovers.
  await admin.from('rate_limit_events').delete().gte('id', 0)
  await admin.from('applications').delete().eq('email', TEST_EMAIL)
})

afterAll(async () => {
  await admin.from('rate_limit_events').delete().gte('id', 0)
  await admin.from('applications').delete().eq('email', TEST_EMAIL)
})

describe('submit-application (end to end)', () => {
  it('stores a valid short application for the right client', async () => {
    const before = Date.now()

    const result = await invoke(anon, 'submit-application', validBody())

    expect(result.status).toBe(201)
    expect(result.body).toEqual({ ok: true })

    const rows = await storedApplications()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      client_id: DEMO.klinik.clientId,
      job_id: DEMO.klinik.jobId,
      first_name: 'Ende',
      phone: '+491713920055',
      status: 'neu',
      consent_version: '2026-12',
    })
    const consentAt = Date.parse(rows[0].consent_given_at)
    expect(consentAt).toBeGreaterThanOrEqual(before - 5000)
    expect(consentAt).toBeLessThanOrEqual(Date.now() + 5000)
  })

  it('keeps the application when the scoring cannot start (fail-safe)', async () => {
    const result = await invoke(anon, 'submit-application', validBody())
    expect(result.status).toBe(201)

    const [row] = await storedApplications()
    // n8n down: stays "pending". n8n up: may already be scored. Never lost.
    expect(['pending', 'done', 'failed']).toContain(row.scoring_status)
    expect(row.status).toBe('neu')
  })

  it('makes the new application visible to its own client only', async () => {
    await invoke(anon, 'submit-application', validBody())
    const pflegeheim = await userClient(DEMO.pflegeheim.email, DEMO.pflegeheim.password)

    const own = await klinik.from('applications').select('id').eq('email', TEST_EMAIL)
    const foreign = await pflegeheim.from('applications').select('id').eq('email', TEST_EMAIL)

    expect(own.data).toHaveLength(1)
    expect(foreign.data).toEqual([])
  })

  it('answers 400 with field messages and stores nothing', async () => {
    const result = await invoke(anon, 'submit-application', validBody({ phone: 'abc', consent: false }))

    expect(result.status).toBe(400)
    expect(result.body.error).toBe('validation_failed')
    expect(Object.keys(result.body.fields).sort()).toEqual(['consent', 'phone'])
    expect(await storedApplications()).toEqual([])
  })

  it('drops honeypot submissions silently', async () => {
    const result = await invoke(anon, 'submit-application', validBody({ website: 'https://spam.example' }))

    expect(result.status).toBe(201)
    expect(await storedApplications()).toEqual([])
  })

  it('answers 404 for an unknown job', async () => {
    const result = await invoke(
      anon,
      'submit-application',
      validBody({ job_id: 'a1000000-0000-4000-8000-00000000ffff' }),
    )
    expect(result.status).toBe(404)
  })

  it('rate-limits the sixth application from the same address', async () => {
    const statuses: number[] = []
    for (let i = 0; i < 6; i += 1) {
      statuses.push((await invoke(anon, 'submit-application', validBody())).status)
    }
    expect(statuses).toEqual([201, 201, 201, 201, 201, 429])
    expect(await storedApplications()).toHaveLength(5)
  })

  it('cannot dodge the rate limit with forged IP headers', async () => {
    const { apiUrl, publishableKey } = localStack()
    const statuses: number[] = []
    for (let i = 0; i < 6; i += 1) {
      const response = await fetch(`${apiUrl}/functions/v1/submit-application`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: publishableKey,
          // A "new" address on every attempt, in every header a client could try.
          'X-Forwarded-For': `198.51.100.${i + 1}`,
          'CF-Connecting-IP': `198.51.100.${i + 1}`,
          'X-Real-IP': `198.51.100.${i + 1}`,
        },
        body: JSON.stringify(validBody()),
      })
      statuses.push(response.status)
    }
    expect(statuses).toEqual([201, 201, 201, 201, 201, 429])
  })

  it('refuses calls without the project key', async () => {
    const response = await fetch(`${localStack().apiUrl}/functions/v1/submit-application`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody()),
    })
    expect(response.status).toBe(401)
    expect(await storedApplications()).toEqual([])
  })
})

describe('rescore-application (end to end)', () => {
  let ownApp: string
  let foreignApp: string

  beforeAll(async () => {
    ownApp = await createApplication(adminClient(), DEMO.klinik, {
      scoring_status: 'done',
      score: 70,
      scored_at: new Date().toISOString(),
    })
    foreignApp = await createApplication(adminClient(), DEMO.pflegeheim)
  })

  afterAll(async () => {
    await adminClient().from('applications').delete().in('id', [ownApp, foreignApp])
  })

  it('refuses visitors who are not logged in', async () => {
    const result = await invoke(anon, 'rescore-application', { application_id: ownApp })
    expect(result.status).toBe(401)
  })

  it('answers 404 for an application of another client and leaves it untouched', async () => {
    const result = await invoke(klinik, 'rescore-application', { application_id: foreignApp })

    expect(result.status).toBe(404)
    const row = await admin.from('applications').select('scoring_status').eq('id', foreignApp).single()
    expect(row.data?.scoring_status).toBe('pending')
  })

  it('starts the scoring for an own application, or keeps the old result when n8n is down', async () => {
    const result = await invoke(klinik, 'rescore-application', { application_id: ownApp })
    const row = await admin.from('applications').select('scoring_status, score').eq('id', ownApp).single()

    if (result.status === 202) {
      // n8n accepted the job: pending until the workflow writes the result.
      expect(['pending', 'done', 'failed']).toContain(row.data?.scoring_status)
    } else {
      expect(result.status).toBe(503)
      expect(result.body.error).toBe('scoring_unavailable')
      expect(row.data).toEqual({ scoring_status: 'done', score: 70 })
    }
  })

  it('answers 400 for a malformed id', async () => {
    const result = await invoke(klinik, 'rescore-application', { application_id: 'nope' })
    expect(result.status).toBe(400)
  })

  it('limits how often one user can start a new scoring', async () => {
    const statuses: number[] = []
    for (let i = 0; i < 11; i += 1) {
      statuses.push((await invoke(klinik, 'rescore-application', { application_id: ownApp })).status)
    }
    // Ten attempts get through to n8n (202) or to the fail-safe (503); the eleventh is refused.
    expect(statuses.slice(0, 10).every((status) => status === 202 || status === 503)).toBe(true)
    expect(statuses[10]).toBe(429)
  })
})

describe('extract-customer-data (end to end)', () => {
  // Only the guards in front of the workflow are tested here. A full run would
  // be an AI call; the workflow itself is covered by tests/n8n.
  const TEXTS = { fragebogen: 'Name der Einrichtung: Haus Beispiel', transkript: 'Anna: Wir zahlen 3.000 Euro.' }
  let agentur: SupabaseClient

  beforeAll(async () => {
    agentur = await userClient('demo.agentur@example.com', 'Demo-Agentur-2026')
  })

  it('refuses visitors who are not logged in', async () => {
    const result = await invoke(anon, 'extract-customer-data', TEXTS)
    expect(result.status).toBe(401)
  })

  it('refuses a logged-in client: the page is for agency staff only', async () => {
    const result = await invoke(klinik, 'extract-customer-data', TEXTS)

    expect(result.status).toBe(403)
    expect(result.body.error).toBe('forbidden')
  })

  it('tells agency staff in German which text is missing, without starting a run', async () => {
    const result = await invoke(agentur, 'extract-customer-data', { ...TEXTS, transkript: '   ' })

    expect(result.status).toBe(400)
    expect(result.body.message).toContain('Transkript')
    const runs = await admin.from('rate_limit_events').select('id', { count: 'exact', head: true })
    expect(runs.count).toBe(0)
  })
})
