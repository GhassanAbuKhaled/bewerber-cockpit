/**
 * Hands an application over to the n8n workflow "Bewerbung bewerten".
 *
 * - The browser never talks to n8n. Only this server-side call does.
 * - The payload carries the application id and nothing else: no name, no
 *   phone number, no e-mail leaves Supabase on this path.
 * - It never throws. If n8n is down the application is already saved and
 *   simply stays "pending" (fail-safe).
 */

export type ScoringEvent = 'application.created' | 'application.rescore'

export interface ScoringWebhookConfig {
  /** Secret N8N_WEBHOOK_URL */
  url: string | undefined
  /** Secret N8N_WEBHOOK_SECRET, sent as X-Webhook-Secret */
  secret: string | undefined
  timeoutMs?: number
  fetchImpl?: typeof fetch
}

export type TriggerResult =
  | { ok: true }
  | { ok: false; reason: 'not_configured' | 'unreachable' | 'rejected'; detail: string }

export const WEBHOOK_SECRET_HEADER = 'X-Webhook-Secret'
const DEFAULT_TIMEOUT_MS = 4000

export async function triggerScoring(
  config: ScoringWebhookConfig,
  payload: { applicationId: string; event: ScoringEvent },
): Promise<TriggerResult> {
  if (!config.url || !config.secret) {
    return { ok: false, reason: 'not_configured', detail: 'N8N_WEBHOOK_URL or N8N_WEBHOOK_SECRET is missing' }
  }

  const fetchImpl = config.fetchImpl ?? fetch
  try {
    const response = await fetchImpl(config.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [WEBHOOK_SECRET_HEADER]: config.secret,
      },
      body: JSON.stringify({ event: payload.event, application_id: payload.applicationId }),
      signal: AbortSignal.timeout(config.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    })
    // Free the connection; the body is not needed.
    await response.body?.cancel()
    if (!response.ok) {
      return { ok: false, reason: 'rejected', detail: `n8n answered with HTTP ${response.status}` }
    }
    return { ok: true }
  } catch (error) {
    const detail = error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error'
    return { ok: false, reason: 'unreachable', detail }
  }
}
