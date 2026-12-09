/**
 * Sends a questionnaire and a transcript to the n8n workflow "Kundendaten
 * auslesen" and returns the checked customer data.
 *
 * - The browser never talks to n8n. Only this server-side call does, with the
 *   shared secret.
 * - Unlike the scoring webhook this call waits for the result: the workflow
 *   answers after its one AI call, usually within 15 seconds.
 * - It never throws, and it never passes on an answer it has not checked.
 */
import { customerDataSchema, type CustomerData, type OnboardingTexts } from './customer-data.ts'
import { WEBHOOK_SECRET_HEADER } from './scoring-webhook.ts'

export interface CustomerDataWebhookConfig {
  /** Optional secret N8N_CUSTOMER_DATA_WEBHOOK_URL. */
  url: string | undefined
  /** Secret N8N_WEBHOOK_URL: the workflow "Bewerbung bewerten" on the same n8n. */
  scoringUrl: string | undefined
  /** Secret N8N_WEBHOOK_SECRET, sent as X-Webhook-Secret */
  secret: string | undefined
  timeoutMs?: number
  fetchImpl?: typeof fetch
}

export type ExtractResult =
  | { ok: true; data: CustomerData }
  /** The workflow gave up after its second try. `message` is its reason, in German. */
  | { ok: false; reason: 'manual_review'; message: string }
  /** The proxy in front of n8n refused the request because of its size. */
  | { ok: false; reason: 'too_large' }
  | { ok: false; reason: 'not_configured' | 'unreachable' | 'rejected' | 'invalid_answer'; detail: string }

/** Path of the workflow's webhook, next to the scoring webhook on the same n8n. */
export const CUSTOMER_DATA_WEBHOOK_PATH = 'kundendaten-auslesen'

/** The workflow's own answer when it ends in "Manuell prüfen". */
const MANUAL_REVIEW_STATUS = 422

/**
 * The AI call takes about 15 seconds. The workflow may try twice, so the wait
 * is generous, but it ends before the platform would cut the function off.
 */
const DEFAULT_TIMEOUT_MS = 100_000

/**
 * Both workflows run on the same n8n, so their webhooks differ only in the
 * last part of the path. Without an own URL the scoring URL is the base, and
 * no second secret has to be kept in step.
 */
export function customerDataWebhookUrl(config: Pick<CustomerDataWebhookConfig, 'url' | 'scoringUrl'>): string | null {
  if (config.url) return config.url
  if (!config.scoringUrl) return null
  try {
    return new URL(CUSTOMER_DATA_WEBHOOK_PATH, config.scoringUrl).toString()
  } catch {
    return null
  }
}

export async function requestCustomerData(
  config: CustomerDataWebhookConfig,
  texts: OnboardingTexts,
): Promise<ExtractResult> {
  const url = customerDataWebhookUrl(config)
  if (!url || !config.secret) {
    return { ok: false, reason: 'not_configured', detail: 'N8N_WEBHOOK_URL or N8N_WEBHOOK_SECRET is missing' }
  }

  const fetchImpl = config.fetchImpl ?? fetch
  try {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [WEBHOOK_SECRET_HEADER]: config.secret,
      },
      body: JSON.stringify({ fragebogen: texts.fragebogen, transkript: texts.transkript }),
      signal: AbortSignal.timeout(config.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    })

    const body: unknown = await response.json().catch(() => null)

    if (response.status === MANUAL_REVIEW_STATUS) {
      const message = (body as { message?: unknown } | null)?.message
      return {
        ok: false,
        reason: 'manual_review',
        // The reason comes from the workflow. Keep it short, whatever it is.
        message: typeof message === 'string' && message.trim() !== '' ? message.slice(0, 500) : 'Manuell prüfen.',
      }
    }
    if (response.status === 413) return { ok: false, reason: 'too_large' }
    if (!response.ok) {
      return { ok: false, reason: 'rejected', detail: `n8n answered with HTTP ${response.status}` }
    }

    const parsed = customerDataSchema.safeParse(body)
    if (!parsed.success) {
      const where = parsed.error.issues[0]?.path.join('.') || 'the answer'
      return { ok: false, reason: 'invalid_answer', detail: `unexpected shape at ${where}` }
    }
    return { ok: true, data: parsed.data }
  } catch (error) {
    const detail = error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error'
    return { ok: false, reason: 'unreachable', detail }
  }
}
