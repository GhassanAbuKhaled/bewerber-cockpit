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
  it('takes the first address of x-forwarded-for', () => {
    expect(clientIp(request('{}', { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }))).toBe('203.0.113.7')
  })

  it('falls back to x-real-ip, then to "unknown"', () => {
    expect(clientIp(request('{}', { 'x-real-ip': '203.0.113.8' }))).toBe('203.0.113.8')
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
