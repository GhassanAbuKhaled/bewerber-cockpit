/** Reads the Edge Function configuration (Supabase secrets) in one place. */
import { parseAllowedOrigins } from './cors.ts'
import { triggerScoring, type ScoringEvent, type TriggerResult } from './scoring-webhook.ts'

export function allowedOrigins(): string[] {
  return parseAllowedOrigins(Deno.env.get('ALLOWED_ORIGINS'))
}

/**
 * Salt for the rate limit hash. RATE_LIMIT_SALT is optional: without it the
 * project's own secret key material is used, which is also secret and stable.
 */
export function rateLimitSalt(): string {
  return (
    Deno.env.get('RATE_LIMIT_SALT') ||
    Deno.env.get('SUPABASE_SECRET_KEYS') ||
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ||
    'bewerber-cockpit-local'
  )
}

/** Calls the n8n workflow with the URL and secret from the Supabase secrets. */
export function startScoring(applicationId: string, event: ScoringEvent): Promise<TriggerResult> {
  return triggerScoring(
    { url: Deno.env.get('N8N_WEBHOOK_URL'), secret: Deno.env.get('N8N_WEBHOOK_SECRET') },
    { applicationId, event },
  )
}
