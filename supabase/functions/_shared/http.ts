/** Small HTTP helpers shared by the Edge Functions. No dependencies. */

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  })
}

export type ParsedBody = { ok: true; value: unknown } | { ok: false; reason: 'too_large' | 'invalid_json' }

/** Reads a JSON body, refusing anything larger than a short form could ever be. */
export async function readJson(req: Request, maxBytes = 10_000): Promise<ParsedBody> {
  const text = await req.text()
  if (new TextEncoder().encode(text).length > maxBytes) return { ok: false, reason: 'too_large' }
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch {
    return { ok: false, reason: 'invalid_json' }
  }
}

/** The caller's IP as reported by the platform's proxy. Used only for the rate limit. */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for')
  const first = forwarded?.split(',')[0]?.trim()
  return first || req.headers.get('x-real-ip')?.trim() || 'unknown'
}

/**
 * Keyed hash (HMAC-SHA-256) of an IP address. We never store the address
 * itself; without the salt the hash cannot be turned back into an IP.
 */
export async function hashIp(ip: string, salt: string): Promise<string> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(salt),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(ip))
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
