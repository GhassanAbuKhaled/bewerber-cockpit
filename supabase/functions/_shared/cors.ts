/**
 * CORS for the Edge Functions.
 *
 * ALLOWED_ORIGINS (comma separated) limits which websites may call the
 * functions from a browser, e.g. the GitHub Pages origin plus localhost.
 * Without it every origin is allowed, which is fine for local development.
 *
 * CORS is a browser rule, not authentication: the functions still validate,
 * rate-limit and authorise every request themselves.
 */
import { corsHeaders as supabaseCorsHeaders } from '@supabase/supabase-js/cors'

export function parseAllowedOrigins(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin !== '')
}

export function corsHeadersFor(origin: string | null, allowedOrigins: string[]): Record<string, string> {
  const base: Record<string, string> = {
    ...supabaseCorsHeaders,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  }
  if (allowedOrigins.length === 0) {
    return { ...base, 'Access-Control-Allow-Origin': '*' }
  }
  // Echo the origin only when it is on the list; otherwise the browser gets
  // the first allowed origin and blocks the response.
  const allowed = origin !== null && allowedOrigins.includes(origin) ? origin : allowedOrigins[0]
  return { ...base, 'Access-Control-Allow-Origin': allowed, Vary: 'Origin' }
}

type Handler = (req: Request) => Promise<Response>

/** Answers preflight requests and adds the CORS headers to every response. */
export function withCors(handler: Handler, allowedOrigins: string[]): Handler {
  return async (req) => {
    const headers = corsHeadersFor(req.headers.get('origin'), allowedOrigins)
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers })
    }
    const response = await handler(req)
    const merged = new Headers(response.headers)
    for (const [name, value] of Object.entries(headers)) merged.set(name, value)
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: merged,
    })
  }
}
