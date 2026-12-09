/**
 * extract-customer-data: "Kundendaten auslesen" on the page "Onboarding".
 *
 * Takes the questionnaire and the transcript, hands them to the n8n workflow
 * "Kundendaten auslesen" and returns its checked answer. Nothing is stored
 * here: the function is the guarded door between the browser and n8n.
 *
 * Only for logged-in agency staff. The role check is not written here:
 * `isAgencyUser` reads the caller's own profile with the caller's JWT, so Row
 * Level Security decides what it may see.
 */
import { onboardingTextsSchema, type OnboardingTexts } from '../_shared/customer-data.ts'
import type { ExtractResult } from '../_shared/customer-data-webhook.ts'
import { json, readJson } from '../_shared/http.ts'

export interface ExtractDeps {
  /** RLS-scoped lookup with the caller's token: is this user agency staff? */
  isAgencyUser(): Promise<boolean>
  /**
   * False when this user is over the rate limit. Every run is an AI call
   * that costs money, so it is limited per user and counts towards the same
   * global daily cap as the scoring of applications.
   */
  registerRun(): Promise<boolean>
  /** Must not throw. */
  extract(texts: OnboardingTexts): Promise<ExtractResult>
  log(message: string): void
}

/** Two texts of at most 20,000 characters each, as JSON. */
const MAX_BODY_BYTES = 100_000

const UNAVAILABLE = 'Das Auslesen ist gerade nicht erreichbar. Bitte versuchen Sie es später erneut.'

export async function handleExtract(req: Request, deps: ExtractDeps): Promise<Response> {
  if (req.method !== 'POST') {
    return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST' })
  }

  const body = await readJson(req, MAX_BODY_BYTES)
  if (!body.ok && body.reason === 'too_large') {
    return json({ error: 'too_large', message: 'Die Texte sind zu lang.' }, 413)
  }
  const parsed = body.ok ? onboardingTextsSchema.safeParse(body.value) : null
  if (!parsed?.success) {
    const message = parsed?.error.issues[0]?.message ?? 'Ungültige Anfrage.'
    return json({ error: 'invalid_request', message }, 400)
  }

  try {
    if (!(await deps.isAgencyUser())) {
      return json({ error: 'forbidden', message: 'Dieser Bereich ist nur für die Agentur.' }, 403)
    }

    if (!(await deps.registerRun())) {
      return json(
        {
          error: 'rate_limited',
          message: 'Zu viele Läufe in kurzer Zeit. Bitte versuchen Sie es in einigen Minuten erneut.',
        },
        429,
        { 'Retry-After': '600' },
      )
    }

    const result = await deps.extract(parsed.data).catch((error: unknown): ExtractResult => ({
      ok: false,
      reason: 'unreachable',
      detail: error instanceof Error ? error.message : 'unknown error',
    }))

    if (result.ok) return json(result.data, 200)

    if (result.reason === 'manual_review') {
      // The workflow gave up after its second try. Its reason is meant for the person at the screen.
      return json({ error: 'manual_review', message: result.message }, 422)
    }

    if (result.reason === 'too_large') {
      // The public tunnel in front of n8n lets only small requests through.
      return json(
        { error: 'too_large', message: 'Die Texte sind zusammen zu lang für die Verbindung zu n8n. Bitte kürzen.' },
        413,
      )
    }

    // The log never contains the texts, only why the call failed.
    deps.log(`extraction failed: ${result.reason} (${result.detail})`)
    if (result.reason === 'invalid_answer') {
      return json(
        { error: 'invalid_answer', message: 'Die Antwort hatte nicht die erwartete Form. Bitte manuell prüfen.' },
        502,
      )
    }
    return json({ error: 'extraction_unavailable', message: UNAVAILABLE }, 503)
  } catch (error) {
    deps.log(`extraction failed: ${error instanceof Error ? error.message : 'unknown error'}`)
    return json({ error: 'server_error', message: 'Das Auslesen konnte nicht gestartet werden.' }, 500)
  }
}
