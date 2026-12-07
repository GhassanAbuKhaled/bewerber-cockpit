import { describe, expect, it } from 'vitest'
import { clientIp, hashIp, json, readJson } from './http.ts'

function request(body: string, headers: Record<string, string> = {}): Request {
  return new Request('https://example.com/fn', { method: 'POST', body, headers })
}

describe('json', () => {
  it('builds a JSON response with status and extra headers', async () => {
    const response = json({ ok: true }, 201, { 'Retry-After': '60' })
    expect(response.status).toBe(201)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(response.headers.get('retry-after')).toBe('60')
    expect(await response.json()).toEqual({ ok: true })
  })
})

describe('readJson', () => {
  it('parses a JSON body', async () => {
    expect(await readJson(request('{"a":1}'))).toEqual({ ok: true, value: { a: 1 } })
  })

  it('reports invalid JSON instead of throwing', async () => {
    expect(await readJson(request('{nope'))).toEqual({ ok: false, reason: 'invalid_json' })
    expect(await readJson(request(''))).toEqual({ ok: false, reason: 'invalid_json' })
  })

  it('refuses a body by its declared length before reading it', async () => {
    let read = false
    // highWaterMark 0: the stream produces nothing until somebody reads it.
    const body = new ReadableStream<Uint8Array>(
      {
        pull() {
          read = true
          throw new Error('the body must not be read')
        },
      },
      { highWaterMark: 0 },
    )
    const req = new Request('https://example.com/fn', {
      method: 'POST',
      body,
      headers: { 'content-length': '5000000' },
      duplex: 'half',
    } as RequestInit)

    expect(await readJson(req, 1000)).toEqual({ ok: false, reason: 'too_large' })
    expect(read).toBe(false)
  })

  it('stops reading a streamed body as soon as it exceeds the limit', async () => {
    let chunksSent = 0
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunksSent += 1
        controller.enqueue(new Uint8Array(400).fill(120)) // endless stream of "x"
      },
    })
    const req = new Request('https://example.com/fn', { method: 'POST', body, duplex: 'half' } as RequestInit)

    expect(await readJson(req, 1000)).toEqual({ ok: false, reason: 'too_large' })
    expect(chunksSent).toBeLessThan(10)
  })

  it('reads multi-byte characters correctly across chunk borders', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify({ name: 'Yıldız Müller' }))
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const byte of bytes) controller.enqueue(new Uint8Array([byte]))
        controller.close()
      },
    })
    const req = new Request('https://example.com/fn', { method: 'POST', body, duplex: 'half' } as RequestInit)

    expect(await readJson(req)).toEqual({ ok: true, value: { name: 'Yıldız Müller' } })
  })

  it('refuses oversized bodies, counting bytes not characters', async () => {
    expect(await readJson(request(JSON.stringify({ a: 'x'.repeat(200) })), 100)).toEqual({
      ok: false,
      reason: 'too_large',
    })
    // 40 "ä" are 40 characters but 80 bytes.
    expect(await readJson(request(JSON.stringify('ä'.repeat(40))), 60)).toEqual({
      ok: false,
      reason: 'too_large',
    })
  })
})

describe('clientIp', () => {
  it('uses the hop our own proxy appended to x-forwarded-for', () => {
    expect(clientIp(request('{}', { 'x-forwarded-for': ' 203.0.113.9 ' }))).toBe('203.0.113.9')
    expect(clientIp(request('{}', { 'x-forwarded-for': '10.0.0.1, 203.0.113.7' }))).toBe('203.0.113.7')
  })

  it('ignores addresses a client put into x-forwarded-for itself', () => {
    // The client claims to be 1.2.3.4; the proxy appended the real address.
    expect(clientIp(request('{}', { 'x-forwarded-for': '1.2.3.4, 203.0.113.7' }))).toBe('203.0.113.7')
  })

  it('ignores forged platform headers when no trusted header is configured', () => {
    const forged = {
      'cf-connecting-ip': '1.1.1.1',
      'x-real-ip': '2.2.2.2',
      'x-forwarded-for': '3.3.3.3, 203.0.113.7',
    }
    expect(clientIp(request('{}', forged))).toBe('203.0.113.7')
  })

  it('reads only the configured header when one is trusted', () => {
    const headers = { 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '1.2.3.4, 5.6.7.8' }
    expect(clientIp(request('{}', headers), 'cf-connecting-ip')).toBe('203.0.113.7')
  })

  it('does not fall back to another header when the trusted one is missing', () => {
    expect(clientIp(request('{}', { 'x-forwarded-for': '1.2.3.4' }), 'cf-connecting-ip')).toBe('unknown')
  })

  it('returns "unknown" when there is nothing to go by', () => {
    expect(clientIp(request('{}'))).toBe('unknown')
  })
})

describe('hashIp', () => {
  it('is stable for the same IP and salt', async () => {
    expect(await hashIp('203.0.113.7', 'salt')).toBe(await hashIp('203.0.113.7', 'salt'))
  })

  it('differs per IP and per salt, and never contains the IP', async () => {
    const hash = await hashIp('203.0.113.7', 'salt')
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hash).not.toContain('203.0.113.7')
    expect(await hashIp('203.0.113.8', 'salt')).not.toBe(hash)
    expect(await hashIp('203.0.113.7', 'other-salt')).not.toBe(hash)
  })
})
