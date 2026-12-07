import type { SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  adminClient,
  anonClient,
  createApplication,
  DEMO,
  sql,
  sqlSession,
  userClient,
} from './local-stack.ts'

const PERMISSION_DENIED = '42501'

let admin: SupabaseClient
let anon: SupabaseClient
let klinik: SupabaseClient
let pflegeheim: SupabaseClient

// Throwaway rows, one per tenant, removed again in afterAll.
let klinikApp: string
let pflegeheimApp: string
let inactiveJobId: string
let leadId: string

beforeAll(async () => {
  admin = adminClient()
  anon = anonClient()
  klinik = await userClient(DEMO.klinik.email, DEMO.klinik.password)
  pflegeheim = await userClient(DEMO.pflegeheim.email, DEMO.pflegeheim.password)

  klinikApp = await createApplication(admin, DEMO.klinik)
  pflegeheimApp = await createApplication(admin, DEMO.pflegeheim)

  const job = await admin
    .from('jobs')
    .insert({
      client_id: DEMO.klinik.clientId,
      title: 'Inaktive Teststelle',
      job_group: 'sonstige',
      city: 'Hamburg',
      description: 'nicht öffentlich',
      requirements: 'keine',
      is_active: false,
    })
    .select('id')
    .single()
  if (job.error) throw job.error
  inactiveJobId = job.data.id

  const lead = await admin
    .from('leads')
    .insert({ employer_name: 'Test-Arbeitgeber RLS', city: 'Hamburg', open_positions: 3, source: 'test' })
    .select('id')
    .single()
  if (lead.error) throw lead.error
  leadId = lead.data.id
})

afterAll(async () => {
  await admin.from('applications').delete().in('id', [klinikApp, pflegeheimApp])
  await admin.from('jobs').delete().eq('id', inactiveJobId)
  await admin.from('leads').delete().eq('id', leadId)
})

describe('public visitor (anon)', () => {
  it('reads active jobs with the name of the facility', async () => {
    const { data, error } = await anon
      .from('jobs')
      .select('id, title, city, client:clients(name, city)')
    expect(error).toBeNull()
    expect(data!.length).toBeGreaterThanOrEqual(3)
    expect(data!.every((job) => job.client !== null)).toBe(true)
  })

  it('does not see inactive jobs', async () => {
    const { data, error } = await anon.from('jobs').select('id').eq('id', inactiveJobId)
    expect(error).toBeNull()
    expect(data).toEqual([])
  })

  it('cannot read the internal scoring criteria of a job', async () => {
    const { error } = await anon.from('jobs').select('requirements')
    expect(error?.code).toBe(PERMISSION_DENIED)
  })

  it('cannot read the notification address of a facility', async () => {
    const { error } = await anon.from('clients').select('notification_email')
    expect(error?.code).toBe(PERMISSION_DENIED)
  })

  it.each(['applications', 'messages', 'profiles', 'leads', 'rate_limit_events'])(
    'cannot read %s',
    async (table) => {
      const { error } = await anon.from(table).select('*')
      expect(error?.code).toBe(PERMISSION_DENIED)
    },
  )

  it('cannot insert an application directly (only the Edge Function may)', async () => {
    const { error } = await anon.from('applications').insert({
      client_id: DEMO.klinik.clientId,
      job_id: DEMO.klinik.jobId,
      first_name: 'Direkt',
      last_name: 'Eingefügt',
      phone: '+4917139200098',
      email: 'direkt@example.com',
      job_group: 'pflegefachkraft',
      experience_years: 1,
      has_nursing_exam: true,
      employment_type: 'vollzeit',
      has_drivers_license: false,
      earliest_start: '2027-01-01',
      consent_given_at: new Date().toISOString(),
      consent_version: 'test',
    })
    expect(error?.code).toBe(PERMISSION_DENIED)
  })

  it('cannot call the internal functions', async () => {
    const rate = await anon.rpc('register_rate_limit_event', { p_bucket: 'a'.repeat(32) })
    expect(rate.error?.code).toBe(PERMISSION_DENIED)

    const contact = await anon.rpc('log_contact', {
      p_application_id: klinikApp,
      p_channel: 'whatsapp',
      p_body: 'x',
    })
    expect(contact.error?.code).toBe(PERMISSION_DENIED)

    // Functions in the "private" schema are not exposed at all.
    const purge = await anon.rpc('purge_expired_data')
    expect(purge.error).not.toBeNull()
  })
})

describe('tenant isolation (authenticated)', () => {
  it('shows each user only the applications of their own client', async () => {
    const a = await klinik.from('applications').select('id, client_id')
    const b = await pflegeheim.from('applications').select('id, client_id')
    expect(a.error).toBeNull()
    expect(b.error).toBeNull()

    expect(a.data!.length).toBeGreaterThan(0)
    expect(b.data!.length).toBeGreaterThan(0)
    expect(a.data!.every((row) => row.client_id === DEMO.klinik.clientId)).toBe(true)
    expect(b.data!.every((row) => row.client_id === DEMO.pflegeheim.clientId)).toBe(true)
  })

  it('returns nothing when asking for a foreign application by id', async () => {
    const { data, error } = await klinik.from('applications').select('id').eq('id', pflegeheimApp)
    expect(error).toBeNull()
    expect(data).toEqual([])
  })

  it('limits jobs, clients, profiles and messages to the own client', async () => {
    const jobs = await klinik.from('jobs').select('client_id')
    expect(jobs.data!.every((row) => row.client_id === DEMO.klinik.clientId)).toBe(true)

    const clients = await klinik.from('clients').select('id')
    expect(clients.data).toEqual([{ id: DEMO.klinik.clientId }])

    const profiles = await klinik.from('profiles').select('id')
    expect(profiles.data).toEqual([{ id: DEMO.klinik.userId }])

    const messages = await klinik.from('messages').select('client_id')
    expect(messages.data!.every((row) => row.client_id === DEMO.klinik.clientId)).toBe(true)
  })

  it('still hides the notification address from logged-in users', async () => {
    const { error } = await klinik.from('clients').select('notification_email')
    expect(error?.code).toBe(PERMISSION_DENIED)
  })

  it('hides leads from client users', async () => {
    const { data, error } = await klinik.from('leads').select('id')
    expect(error).toBeNull()
    expect(data).toEqual([])
  })

  it('allows changing the status of an own application', async () => {
    const { data, error } = await klinik
      .from('applications')
      .update({ status: 'gespraech' })
      .eq('id', klinikApp)
      .select('id, status')
    expect(error).toBeNull()
    expect(data).toEqual([{ id: klinikApp, status: 'gespraech' }])

    await admin.from('applications').update({ status: 'neu' }).eq('id', klinikApp)
  })

  it('cannot change the status of a foreign application', async () => {
    const { data, error } = await klinik
      .from('applications')
      .update({ status: 'abgesagt' })
      .eq('id', pflegeheimApp)
      .select('id')
    expect(error).toBeNull()
    expect(data).toEqual([])

    const check = await admin.from('applications').select('status').eq('id', pflegeheimApp).single()
    expect(check.data?.status).toBe('neu')
  })

  it('cannot change anything but the status (e.g. the AI score)', async () => {
    const score = await klinik.from('applications').update({ score: 100 }).eq('id', klinikApp)
    expect(score.error?.code).toBe(PERMISSION_DENIED)

    const move = await klinik
      .from('applications')
      .update({ client_id: DEMO.pflegeheim.clientId })
      .eq('id', klinikApp)
    expect(move.error?.code).toBe(PERMISSION_DENIED)
  })

  it('cannot create applications from the dashboard', async () => {
    const { error } = await klinik.from('applications').insert({
      client_id: DEMO.klinik.clientId,
      job_id: DEMO.klinik.jobId,
      first_name: 'x',
      last_name: 'y',
      phone: '+4917139200097',
      email: 'x@example.com',
      job_group: 'sonstige',
      experience_years: 0,
      has_nursing_exam: false,
      employment_type: 'vollzeit',
      has_drivers_license: false,
      earliest_start: '2027-01-01',
      consent_given_at: new Date().toISOString(),
      consent_version: 'test',
    })
    expect(error?.code).toBe(PERMISSION_DENIED)
  })

  it('cannot write a message into a foreign contact log', async () => {
    // Honest client_id: rejected by RLS.
    const foreign = await klinik.from('messages').insert({
      application_id: pflegeheimApp,
      client_id: DEMO.pflegeheim.clientId,
      channel: 'whatsapp',
      body: 'fremd',
    })
    expect(foreign.error).not.toBeNull()

    // Spoofed client_id: passes RLS, rejected by the composite foreign key.
    const spoofed = await klinik.from('messages').insert({
      application_id: pflegeheimApp,
      client_id: DEMO.klinik.clientId,
      channel: 'whatsapp',
      body: 'fremd',
    })
    expect(spoofed.error?.code).toBe('23503')

    const check = await admin.from('messages').select('id').eq('application_id', pflegeheimApp)
    expect(check.data).toEqual([])
  })
})

describe('agency staff (role "agentur")', () => {
  let agentur: SupabaseClient

  beforeAll(async () => {
    agentur = await userClient('demo.agentur@example.com', 'Demo-Agentur-2026')
  })

  it('sees the leads', async () => {
    const { data, error } = await agentur.from('leads').select('id').eq('id', leadId)
    expect(error).toBeNull()
    expect(data).toHaveLength(1)
  })

  it('sees no applicant data of any client', async () => {
    const applications = await agentur.from('applications').select('id')
    const messages = await agentur.from('messages').select('id')
    expect(applications.error).toBeNull()
    expect(applications.data).toEqual([])
    expect(messages.data).toEqual([])
  })

  it('cannot change or delete leads (only the n8n workflow writes them)', async () => {
    const update = await agentur.from('leads').update({ need_score: 100 }).eq('id', leadId)
    expect(update.error?.code).toBe(PERMISSION_DENIED)
    const removal = await agentur.from('leads').delete().eq('id', leadId)
    expect(removal.error?.code).toBe(PERMISSION_DENIED)
  })
})

describe('log_contact', () => {
  it('logs the message and moves a new application to "kontaktiert"', async () => {
    const appId = await createApplication(admin, DEMO.klinik)

    const { data, error } = await klinik.rpc('log_contact', {
      p_application_id: appId,
      p_channel: 'whatsapp',
      p_body: 'Hallo Test, vielen Dank für Ihre Bewerbung.',
    })
    expect(error).toBeNull()
    expect(data).toMatchObject({
      application_id: appId,
      client_id: DEMO.klinik.clientId,
      channel: 'whatsapp',
      created_by: DEMO.klinik.userId,
    })

    const app = await admin.from('applications').select('status').eq('id', appId).single()
    expect(app.data?.status).toBe('kontaktiert')

    await admin.from('applications').delete().eq('id', appId)
  })

  it('does not move an application backwards', async () => {
    const appId = await createApplication(admin, DEMO.klinik, { status: 'gespraech' })

    const { error } = await klinik.rpc('log_contact', {
      p_application_id: appId,
      p_channel: 'whatsapp',
      p_body: 'Zweite Nachricht',
    })
    expect(error).toBeNull()

    const app = await admin.from('applications').select('status').eq('id', appId).single()
    expect(app.data?.status).toBe('gespraech')

    await admin.from('applications').delete().eq('id', appId)
  })

  it('refuses applications of another client', async () => {
    const { error } = await klinik.rpc('log_contact', {
      p_application_id: pflegeheimApp,
      p_channel: 'whatsapp',
      p_body: 'fremd',
    })
    expect(error?.code).toBe('P0002')

    const app = await admin.from('applications').select('status').eq('id', pflegeheimApp).single()
    expect(app.data?.status).toBe('neu')
  })
})

describe('GDPR: erasure and retention', () => {
  it('deletes an applicant together with the contact log', async () => {
    const appId = await createApplication(admin, DEMO.klinik)
    await klinik.rpc('log_contact', { p_application_id: appId, p_channel: 'whatsapp', p_body: 'Hallo' })

    const { data, error } = await klinik.from('applications').delete().eq('id', appId).select('id')
    expect(error).toBeNull()
    expect(data).toEqual([{ id: appId }])

    const messages = await admin.from('messages').select('id').eq('application_id', appId)
    expect(messages.data).toEqual([])
  })

  it('cannot delete an applicant of another client', async () => {
    const { data, error } = await klinik.from('applications').delete().eq('id', pflegeheimApp).select('id')
    expect(error).toBeNull()
    expect(data).toEqual([])

    const check = await admin.from('applications').select('id').eq('id', pflegeheimApp)
    expect(check.data).toHaveLength(1)
  })

  it('purges applications older than 6 months, including their messages', async () => {
    const sevenMonthsAgo = new Date()
    sevenMonthsAgo.setMonth(sevenMonthsAgo.getMonth() - 7)
    const fiveMonthsAgo = new Date()
    fiveMonthsAgo.setMonth(fiveMonthsAgo.getMonth() - 5)

    const expired = await createApplication(admin, DEMO.klinik, {
      created_at: sevenMonthsAgo.toISOString(),
    })
    const recent = await createApplication(admin, DEMO.klinik, {
      created_at: fiveMonthsAgo.toISOString(),
    })
    await admin.from('messages').insert({
      application_id: expired,
      client_id: DEMO.klinik.clientId,
      channel: 'whatsapp',
      body: 'alt',
    })

    const [{ deleted }] = await sql<{ deleted: number }>(
      'select private.purge_expired_data() as deleted',
    )
    expect(deleted).toBeGreaterThanOrEqual(1)

    const left = await admin.from('applications').select('id').in('id', [expired, recent])
    expect(left.data).toEqual([{ id: recent }])

    const messages = await admin.from('messages').select('id').eq('application_id', expired)
    expect(messages.data).toEqual([])

    await admin.from('applications').delete().eq('id', recent)
  })

  it('has the nightly retention job scheduled', async () => {
    const jobs = await sql<{ schedule: string; active: boolean }>(
      "select schedule, active from cron.job where jobname = 'gdpr-retention-cleanup'",
    )
    expect(jobs).toEqual([{ schedule: '15 3 * * *', active: true }])
  })
})

describe('data integrity', () => {
  it('rejects an application whose job belongs to another client', async () => {
    await expect(
      createApplication(admin, { clientId: DEMO.pflegeheim.clientId, jobId: DEMO.klinik.jobId }),
    ).rejects.toThrow(/foreign key/i)
  })

  it('rejects a phone number that is not E.164', async () => {
    await expect(createApplication(admin, DEMO.klinik, { phone: '0171 3920000' })).rejects.toThrow(
      /check constraint/i,
    )
  })
})

describe('rate limit (register_rate_limit_event)', () => {
  const bucket = `test-${crypto.randomUUID()}`

  afterAll(async () => {
    await admin.from('rate_limit_events').delete().eq('bucket', bucket)
  })

  it('allows up to the limit per bucket, then refuses', async () => {
    const results: boolean[] = []
    for (let i = 0; i < 4; i += 1) {
      const { data, error } = await admin.rpc('register_rate_limit_event', {
        p_bucket: bucket,
        p_max_per_bucket: 3,
      })
      expect(error).toBeNull()
      results.push(data as boolean)
    }
    expect(results).toEqual([true, true, true, false])
  })

  it('makes a concurrent request wait instead of reading a stale count', async () => {
    const racedBucket = `test-${crypto.randomUUID()}`
    const query = 'select public.register_rate_limit_event($1, 1) as allowed'
    const first = await sqlSession()
    const second = await sqlSession()
    try {
      // Request 1 is allowed, but its transaction has not committed yet.
      await first.query('begin')
      const a = await first.query<{ allowed: boolean }>(query, [racedBucket])
      expect(a.rows[0].allowed).toBe(true)

      // Request 2 must block here. Without the advisory lock it would count
      // zero rows (the insert above is still invisible) and be allowed too.
      let settled = false
      const pending = second.query<{ allowed: boolean }>(query, [racedBucket]).then((result) => {
        settled = true
        return result
      })
      await new Promise((resolve) => setTimeout(resolve, 300))
      expect(settled).toBe(false)

      await first.query('commit')
      const b = await pending
      expect(b.rows[0].allowed).toBe(false)
    } finally {
      await first.query('rollback').catch(() => undefined)
      await first.end()
      await second.end()
      await admin.from('rate_limit_events').delete().eq('bucket', racedBucket)
    }
  })

  it('refuses everything once the global daily cap is reached', async () => {
    const { data, error } = await admin.rpc('register_rate_limit_event', {
      p_bucket: `test-${crypto.randomUUID()}`,
      p_max_global_per_day: 0,
    })
    expect(error).toBeNull()
    expect(data).toBe(false)
  })
})
