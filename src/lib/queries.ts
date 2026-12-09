/**
 * All data access of the app in one place (TanStack Query hooks).
 *
 * There is no tenant filter anywhere in this file on purpose: which rows a
 * user gets is decided by Row Level Security in the database, not by the
 * browser. The dashboard simply asks for "applications".
 */
import { FunctionsHttpError } from '@supabase/supabase-js'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ApplicationInput } from '@shared/application-schema.ts'
import { customerDataSchema, type CustomerData, type OnboardingTexts } from '@shared/customer-data.ts'
import type { Database } from './database.types'
import { startOfLocalDay } from './kpis'
import type { ApplicationStatus } from './labels'
import { publicSupabase, supabase } from './supabase'

type Tables = Database['public']['Tables']
export type Application = Tables['applications']['Row'] & { job: { id: string; title: string } | null }
export type Message = Tables['messages']['Row']
export type Lead = Tables['leads']['Row']

export interface PublicJob {
  id: string
  title: string
  job_group: string
  city: string
  description: string
  client: { name: string; city: string; type: string } | null
}

/** How often the list re-checks while a scoring is still running. */
const PENDING_POLL_MS = 4000

/** Error body of an Edge Function, with a German message that can be shown as is. */
export interface FunctionErrorBody {
  error?: string
  message?: string
  fields?: Record<string, string>
}

export class FunctionCallError extends Error {
  readonly status: number
  readonly body: FunctionErrorBody | null

  constructor(status: number, body: FunctionErrorBody | null) {
    super(body?.message ?? 'Der Server ist gerade nicht erreichbar. Bitte versuchen Sie es erneut.')
    this.name = 'FunctionCallError'
    this.status = status
    this.body = body
  }
}

async function toFunctionCallError(error: unknown): Promise<FunctionCallError> {
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response
    const body = (await response.json().catch(() => null)) as FunctionErrorBody | null
    return new FunctionCallError(response.status, body)
  }
  return new FunctionCallError(0, null)
}

// ---------------------------------------------------------------------------
// Public pages (always anonymous)
// ---------------------------------------------------------------------------

const PUBLIC_JOB_COLUMNS = 'id, title, job_group, city, description, client:clients(name, city, type)'

export function usePublicJobs() {
  return useQuery({
    queryKey: ['public-jobs'],
    queryFn: async (): Promise<PublicJob[]> => {
      const { data, error } = await publicSupabase
        .from('jobs')
        .select(PUBLIC_JOB_COLUMNS)
        .order('created_at', { ascending: true })
      if (error) throw error
      return data
    },
  })
}

export function usePublicJob(jobId: string | undefined) {
  return useQuery({
    queryKey: ['public-jobs', jobId],
    enabled: Boolean(jobId),
    queryFn: async (): Promise<PublicJob | null> => {
      const { data, error } = await publicSupabase
        .from('jobs')
        .select(PUBLIC_JOB_COLUMNS)
        .eq('id', jobId!)
        .maybeSingle()
      if (error) throw error
      return data
    },
  })
}

export function useSubmitApplication() {
  return useMutation({
    mutationFn: async (application: ApplicationInput & { website: string }) => {
      const { error } = await publicSupabase.functions.invoke('submit-application', {
        body: application,
      })
      if (error) throw await toFunctionCallError(error)
    },
  })
}

// ---------------------------------------------------------------------------
// Dashboard (logged-in user; RLS limits everything to the user's client)
// ---------------------------------------------------------------------------

export function useProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ['profile', userId],
    enabled: Boolean(userId),
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, role, client:clients(id, name, city, type)')
        .eq('id', userId!)
        .maybeSingle()
      if (error) throw error
      return data
    },
  })
}

export function useApplications() {
  return useQuery({
    queryKey: ['applications'],
    queryFn: async (): Promise<Application[]> => {
      const { data, error } = await supabase
        .from('applications')
        .select('*, job:jobs(id, title)')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
    // Scores arrive asynchronously from n8n: keep looking while one is open.
    refetchInterval: (query) =>
      query.state.data?.some((application) => application.scoring_status === 'pending') ? PENDING_POLL_MS : false,
  })
}

export function useApplication(id: string | undefined) {
  return useQuery({
    queryKey: ['applications', id],
    enabled: Boolean(id),
    queryFn: async (): Promise<Application | null> => {
      const { data, error } = await supabase
        .from('applications')
        .select('*, job:jobs(id, title)')
        .eq('id', id!)
        .maybeSingle()
      if (error) throw error
      return data
    },
    refetchInterval: (query) => (query.state.data?.scoring_status === 'pending' ? PENDING_POLL_MS : false),
  })
}

export function useMessages(applicationId: string | undefined) {
  return useQuery({
    queryKey: ['messages', applicationId],
    enabled: Boolean(applicationId),
    queryFn: async (): Promise<Message[]> => {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('application_id', applicationId!)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

/**
 * Active jobs of the logged-in user's own facility (RLS decides which). The
 * live demo uses it to pick a job whose applications appear in this cockpit.
 */
export function useOwnJobs(enabled: boolean) {
  return useQuery({
    queryKey: ['own-jobs'],
    enabled,
    queryFn: async (): Promise<PublicJob[]> => {
      const { data, error } = await supabase
        .from('jobs')
        .select(PUBLIC_JOB_COLUMNS)
        .eq('is_active', true)
        .order('created_at', { ascending: true })
      if (error) throw error
      return data
    },
  })
}

/** How many applicants were contacted today (distinct applications in the contact log). */
export function useContactsToday(enabled: boolean) {
  return useQuery({
    queryKey: ['contacts-today'],
    enabled,
    queryFn: async (): Promise<number> => {
      const { data, error } = await supabase
        .from('messages')
        .select('application_id')
        .gte('created_at', startOfLocalDay(new Date()).toISOString())
      if (error) throw error
      return new Set(data.map((message) => message.application_id)).size
    },
  })
}

export function useUpdateStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: ApplicationStatus }) => {
      const { data, error } = await supabase.from('applications').update({ status }).eq('id', id).select('id')
      if (error) throw error
      if (data.length === 0) throw new Error('Bewerbung nicht gefunden.')
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['applications'] }),
  })
}

/** GDPR erasure: removes the applicant and, through the cascade, the contact log. */
export function useDeleteApplication() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from('applications').delete().eq('id', id).select('id')
      if (error) throw error
      if (data.length === 0) throw new Error('Bewerbung nicht gefunden.')
    },
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: ['applications', id] })
      queryClient.removeQueries({ queryKey: ['messages', id] })
      return queryClient.invalidateQueries({ queryKey: ['applications'] })
    },
  })
}

/** Writes the contact log entry and moves a new application to "kontaktiert". */
export function useLogContact() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ applicationId, body }: { applicationId: string; body: string }) => {
      const { error } = await supabase.rpc('log_contact', {
        p_application_id: applicationId,
        p_channel: 'whatsapp',
        p_body: body,
      })
      if (error) throw error
    },
    onSettled: (_data, _error, { applicationId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['applications'] }),
        queryClient.invalidateQueries({ queryKey: ['messages', applicationId] }),
        queryClient.invalidateQueries({ queryKey: ['contacts-today'] }),
      ]),
  })
}

export function useRescore() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (applicationId: string) => {
      const { error } = await supabase.functions.invoke('rescore-application', {
        body: { application_id: applicationId },
      })
      if (error) throw await toFunctionCallError(error)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['applications'] }),
  })
}

/**
 * "Kundendaten auslesen" on the page "Onboarding". The Edge Function hands the
 * two texts to n8n and waits for the checked answer (about 15 seconds).
 */
export function useExtractCustomerData() {
  return useMutation({
    mutationFn: async (texts: OnboardingTexts): Promise<CustomerData> => {
      const { data, error } = await supabase.functions.invoke<unknown>('extract-customer-data', { body: texts })
      if (error) throw await toFunctionCallError(error)
      // The function has checked the answer already; the page still does not render what it cannot read.
      const parsed = customerDataSchema.safeParse(data)
      if (!parsed.success) throw new FunctionCallError(502, { message: 'Die Antwort hatte nicht die erwartete Form.' })
      return parsed.data
    },
  })
}

export function useLeads(enabled: boolean) {
  return useQuery({
    queryKey: ['leads'],
    enabled,
    queryFn: async (): Promise<Lead[]> => {
      const { data, error } = await supabase
        .from('leads')
        .select('*')
        .order('need_score', { ascending: false, nullsFirst: false })
      if (error) throw error
      return data
    },
  })
}
