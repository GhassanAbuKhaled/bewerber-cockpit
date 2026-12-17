/**
 * submit-application: the public short application.
 *
 * This file is pure logic. Everything it needs from the outside world
 * (database, n8n, clock) comes in through `SubmitDeps`, so the whole flow is
 * unit-tested without a database. `index.ts` wires in the real dependencies.
 *
 * Order of checks (cheapest and safest first):
 *   1. honeypot     bots are answered with a fake success and nothing is stored
 *   2. validation   zod, the same schema the form uses
 *   3. rate limit   per caller, plus a global daily cap
 *   4. job lookup   the job must exist and be active; it decides the tenant
 *   5. insert       status "neu", scoring_status "pending"
 *   6. n8n          best effort; a failure never loses the application
 */
import {
  applicationSchema,
  CONSENT_VERSION,
  fieldErrors,
  type ApplicationInput,
} from '../_shared/application-schema.ts'
import { json, readJson } from '../_shared/http.ts'
import type { TriggerResult } from '../_shared/scoring-webhook.ts'

/** Hidden form field. Humans never see it; bots fill it in. */
export const HONEYPOT_FIELD = 'website'

export type NewApplication = Omit<ApplicationInput, 'consent'> & {
  client_id: string
  status: 'neu'
  scoring_status: 'pending'
  consent_given_at: string
  consent_version: string
}

export interface SubmitDeps {
  /** Who is calling, as an anonymous key for the rate limit (a salted hash, never the IP). */
  rateLimitKey(req: Request): Promise<string>
  /** False when this caller is over the rate limit. */
  registerSubmission(rateLimitKey: string): Promise<boolean>
  /** The job, if it exists and is open for applications. */
  findActiveJob(jobId: string): Promise<{ id: string; client_id: string } | null>
  insertApplication(application: NewApplication): Promise<{ id: string }>
  /** Must not throw. */
  triggerScoring(applicationId: string): Promise<TriggerResult>
  now(): Date
  /** Receives technical details only, never applicant data. */
  log(message: string): void
}

// The limit counts the last 24 hours, so the exact wait is unknown here.
// An hour is a reasonable moment to try again.
const RETRY_AFTER_SECONDS = 3600

export async function handleSubmit(req: Request, deps: SubmitDeps): Promise<Response> {
  if (req.method !== 'POST') {
    return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST' })
  }

  const body = await readJson(req)
  if (!body.ok) {
    return json(
      { error: 'invalid_request', message: 'Die Anfrage konnte nicht gelesen werden.' },
      body.reason === 'too_large' ? 413 : 400,
    )
  }

  // 1. Honeypot. Answer exactly like a real success so bots learn nothing.
  if (isHoneypotFilled(body.value)) {
    deps.log('honeypot triggered, submission dropped')
    return json({ ok: true }, 201)
  }

  // 2. Validation
  const parsed = applicationSchema.safeParse(body.value)
  if (!parsed.success) {
    return json(
      {
        error: 'validation_failed',
        message: 'Bitte prüfen Sie Ihre Angaben.',
        fields: fieldErrors(parsed.error),
      },
      400,
    )
  }
  const { consent: _consent, ...application } = parsed.data

  try {
    // 3. Rate limit
    if (!(await deps.registerSubmission(await deps.rateLimitKey(req)))) {
      return json(
        {
          error: 'rate_limited',
          message: 'Heute sind schon zu viele Bewerbungen eingegangen. Bitte versuchen Sie es später erneut.',
        },
        429,
        { 'Retry-After': String(RETRY_AFTER_SECONDS) },
      )
    }

    // 4. Job lookup. The tenant (client_id) comes from the job, never from the caller.
    const job = await deps.findActiveJob(application.job_id)
    if (!job) {
      return json({ error: 'job_not_found', message: 'Diese Stelle ist nicht mehr verfügbar.' }, 404)
    }

    // 5. Insert
    const { id } = await deps.insertApplication({
      ...application,
      client_id: job.client_id,
      status: 'neu',
      scoring_status: 'pending',
      consent_given_at: deps.now().toISOString(),
      consent_version: CONSENT_VERSION,
    })

    // 6. n8n. Fail-safe: the application is stored whatever happens here.
    const trigger = await deps.triggerScoring(id).catch((error: unknown): TriggerResult => ({
      ok: false,
      reason: 'unreachable',
      detail: error instanceof Error ? error.message : 'unknown error',
    }))
    if (!trigger.ok) {
      deps.log(`scoring not started for application ${id}: ${trigger.reason} (${trigger.detail})`)
    }

    return json({ ok: true }, 201)
  } catch (error) {
    deps.log(`submit failed: ${error instanceof Error ? error.message : 'unknown error'}`)
    return json(
      {
        error: 'server_error',
        message: 'Ihre Bewerbung konnte gerade nicht gespeichert werden. Bitte versuchen Sie es erneut.',
      },
      500,
    )
  }
}

function isHoneypotFilled(body: unknown): boolean {
  if (typeof body !== 'object' || body === null) return false
  const value = (body as Record<string, unknown>)[HONEYPOT_FIELD]
  return typeof value === 'string' ? value.trim() !== '' : value !== undefined && value !== null
}
