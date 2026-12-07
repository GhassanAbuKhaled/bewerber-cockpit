import { execFileSync } from 'node:child_process'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import pg from 'pg'

/**
 * Connection details of the local Supabase stack, read from the CLI so the
 * tests need no configuration and no committed keys.
 */
interface LocalStack {
  apiUrl: string
  publishableKey: string
  secretKey: string
  dbUrl: string
}

let cached: LocalStack | undefined

export function localStack(): LocalStack {
  if (cached) return cached
  let raw: string
  try {
    raw = execFileSync('supabase', ['status', '-o', 'json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    throw new Error('Local Supabase is not running. Start it with `supabase start`.')
  }
  const status = JSON.parse(raw) as Record<string, string>
  cached = {
    apiUrl: status.API_URL,
    publishableKey: status.PUBLISHABLE_KEY ?? status.ANON_KEY,
    secretKey: status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
    dbUrl: status.DB_URL,
  }
  return cached
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } }

/** Public visitor: publishable key only. */
export function anonClient(): SupabaseClient {
  const { apiUrl, publishableKey } = localStack()
  return createClient(apiUrl, publishableKey, noSession)
}

/** Edge Function / n8n: bypasses RLS. Used here only to build fixtures. */
export function adminClient(): SupabaseClient {
  const { apiUrl, secretKey } = localStack()
  return createClient(apiUrl, secretKey, noSession)
}

/** Logged-in dashboard user. */
export async function userClient(email: string, password: string): Promise<SupabaseClient> {
  const { apiUrl, publishableKey } = localStack()
  const client = createClient(apiUrl, publishableKey, noSession)
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw new Error(`Login failed for ${email}: ${error.message}`)
  return client
}

/** Direct SQL, for things the Data API deliberately does not expose. */
export async function sql<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const client = new pg.Client({ connectionString: localStack().dbUrl })
  await client.connect()
  try {
    const result = await client.query<T>(text, params)
    return result.rows
  } finally {
    await client.end()
  }
}

/** A dedicated connection, for tests that need to hold a transaction open. */
export async function sqlSession(): Promise<pg.Client> {
  const client = new pg.Client({ connectionString: localStack().dbUrl })
  await client.connect()
  return client
}

export const DEMO = {
  klinik: {
    email: 'demo.klinik@example.com',
    password: 'Demo-Klinik-2026',
    userId: 'd1000000-0000-4000-8000-000000000001',
    clientId: '11111111-1111-4111-8111-111111111111',
    jobId: 'a1000000-0000-4000-8000-000000000001',
  },
  pflegeheim: {
    email: 'demo.pflegeheim@example.com',
    password: 'Demo-Pflege-2026',
    userId: 'd2000000-0000-4000-8000-000000000001',
    clientId: '22222222-2222-4222-8222-222222222222',
    jobId: 'a2000000-0000-4000-8000-000000000001',
  },
} as const

/** Inserts a throwaway application so tests never depend on mutable seed rows. */
export async function createApplication(
  admin: SupabaseClient,
  tenant: { clientId: string; jobId: string },
  overrides: Record<string, unknown> = {},
): Promise<string> {
  const { data, error } = await admin
    .from('applications')
    .insert({
      client_id: tenant.clientId,
      job_id: tenant.jobId,
      first_name: 'Test',
      last_name: 'Fixture',
      phone: '+4917139200099',
      email: 'test.fixture@example.com',
      job_group: 'pflegefachkraft',
      experience_years: 3,
      has_nursing_exam: true,
      employment_type: 'vollzeit',
      has_drivers_license: true,
      earliest_start: '2027-02-01',
      consent_given_at: new Date().toISOString(),
      consent_version: 'test',
      ...overrides,
    })
    .select('id')
    .single()
  if (error) throw new Error(`Fixture insert failed: ${error.message}`)
  return data.id as string
}
