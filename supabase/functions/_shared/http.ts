/** Small HTTP helpers shared by the Edge Functions. No dependencies. */

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  })
}

export type ParsedBody = { ok: true; value: unknown } | { ok: false; reason: 'too_large' | 'invalid_json' }

/**
 * Reads a JSON body, refusing anything larger than a short form could ever be.
 * The limit is enforced while reading: an oversized body is rejected by its
 * declared length, or cut off mid-stream, instead of being loaded first.
 */
export async function readJson(req: Request, maxBytes = 10_000): Promise<ParsedBody> {
  const declared = Number(req.headers.get('content-length') ?? '')
  if (Number.isFinite(declared) && declared > maxBytes) return { ok: false, reason: 'too_large' }

  const reader = req.body?.getReader()
  if (!reader) return { ok: false, reason: 'invalid_json' }

  const decoder = new TextDecoder()
  let received = 0
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    received += value.byteLength
    if (received > maxBytes) {
      await reader.cancel()
      return { ok: false, reason: 'too_large' }
    }
    text += decoder.decode(value, { stream: true })
  }
  text += decoder.decode()

  try {
    return { ok: true, value: JSON.parse(text) }
  } catch {
    return { ok: false, reason: 'invalid_json' }
  }
}

/**
 * The caller's IP address. Used only as the key of the rate limit.
 *
 * A client can send any X-Forwarded-For it likes, so the left-most entries of
 * that header are never trusted. Preference:
 *   1. cf-connecting-ip   set by Cloudflare in front of Supabase, overwritten at the edge
 *   2. x-real-ip          set by the platform proxy
 *   3. x-forwarded-for    right-most entry only: the hop our own proxy appended
 */
export function clientIp(req: Request): string {
  const fromPlatform =
    req.headers.get('cf-connecting-ip')?.trim() || req.headers.get('x-real-ip')?.trim()
  if (fromPlatform) return fromPlatform

  const hops = (req.headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((hop) => hop.trim())
    .filter((hop) => hop !== '')
  return hops.at(-1) ?? 'unknown'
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
