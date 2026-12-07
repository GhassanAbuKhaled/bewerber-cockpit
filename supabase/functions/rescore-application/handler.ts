/**
 * rescore-application: "Erneut bewerten" in the dashboard.
 *
 * Only for logged-in users, and only for applications of their own client.
 * The ownership check is not written here: `findOwnApplication` runs with the
 * caller's JWT, so Row Level Security decides. A foreign id simply returns
 * nothing, exactly like an id that does not exist.
 */
import { z } from 'zod'
import { json, readJson } from '../_shared/http.ts'
import type { TriggerResult } from '../_shared/scoring-webhook.ts'

export type ScoringStatus = 'pending' | 'done' | 'failed'

export interface RescoreDeps {
  /**
   * False when this user is over the rate limit. Every rescore is an AI call
   * that costs money, so it is limited per user and counts towards the same
   * global daily cap as new applications.
   */
  registerRescore(): Promise<boolean>
  /** RLS-scoped lookup with the caller's token. */
  findOwnApplication(id: string): Promise<{ id: string; scoring_status: ScoringStatus } | null>
  /** Privileged write: dashboard users may not change scoring columns themselves. */
  setScoringStatus(id: string, status: ScoringStatus): Promise<void>
  /** Must not throw. */
  triggerScoring(applicationId: string): Promise<TriggerResult>
  log(message: string): void
}

const bodySchema = z.object({ application_id: z.uuid() })

export async function handleRescore(req: Request, deps: RescoreDeps): Promise<Response> {
  if (req.method !== 'POST') {
    return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST' })
  }

  const body = await readJson(req, 1000)
  const parsed = body.ok ? bodySchema.safeParse(body.value) : null
  if (!parsed?.success) {
    return json({ error: 'invalid_request', message: 'Ungültige Anfrage.' }, 400)
  }
  const applicationId = parsed.data.application_id

  try {
    const application = await deps.findOwnApplication(applicationId)
    if (!application) {
      return json({ error: 'not_found', message: 'Bewerbung nicht gefunden.' }, 404)
    }

    if (!(await deps.registerRescore())) {
      return json(
        {
          error: 'rate_limited',
          message: 'Zu viele Bewertungen in kurzer Zeit. Bitte versuchen Sie es in einigen Minuten erneut.',
        },
        429,
        { 'Retry-After': '600' },
      )
    }

    // Mark as pending first: n8n may answer faster than we could write afterwards.
    await deps.setScoringStatus(applicationId, 'pending')

    const trigger = await deps.triggerScoring(applicationId).catch(
      (error: unknown): TriggerResult => ({
        ok: false,
        reason: 'unreachable',
        detail: error instanceof Error ? error.message : 'unknown error',
      }),
    )

    if (!trigger.ok) {
      deps.log(`rescore not started for application ${applicationId}: ${trigger.reason} (${trigger.detail})`)
      // The retry could not start: put the previous state back, so a good
      // result is not thrown away and a failed one is not shown as "running".
      if (application.scoring_status !== 'pending') {
        await deps.setScoringStatus(applicationId, application.scoring_status)
      }
      return json(
        {
          error: 'scoring_unavailable',
          message:
            application.scoring_status === 'done'
              ? 'Die Bewertung ist gerade nicht erreichbar. Die bisherige Bewertung bleibt bestehen.'
              : 'Die Bewertung ist gerade nicht erreichbar. Bitte versuchen Sie es später erneut.',
        },
        503,
      )
    }

    return json({ ok: true }, 202)
  } catch (error) {
    deps.log(`rescore failed: ${error instanceof Error ? error.message : 'unknown error'}`)
    return json({ error: 'server_error', message: 'Die Bewertung konnte nicht gestartet werden.' }, 500)
  }
}
