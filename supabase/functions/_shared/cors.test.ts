import { describe, expect, it, vi } from 'vitest'
import { corsHeadersFor, parseAllowedOrigins, withCors } from './cors.ts'

const PAGES = 'https://example.github.io'
const LOCAL = 'http://localhost:5173'

describe('parseAllowedOrigins', () => {
  it('splits, trims and drops trailing slashes', () => {
    expect(parseAllowedOrigins(` ${PAGES}/ , ${LOCAL} ,`)).toEqual([PAGES, LOCAL])
  })

  it('returns an empty list when nothing is configured', () => {
    expect(parseAllowedOrigins(undefined)).toEqual([])
    expect(parseAllowedOrigins('  ')).toEqual([])
  })
})

describe('corsHeadersFor', () => {
  it('allows every origin when no list is configured', () => {
    expect(corsHeadersFor('https://anything.example', [])['Access-Control-Allow-Origin']).toBe('*')
  })

  it('echoes an origin that is on the list', () => {
    const headers = corsHeadersFor(LOCAL, [PAGES, LOCAL])
    expect(headers['Access-Control-Allow-Origin']).toBe(LOCAL)
    expect(headers.Vary).toBe('Origin')
  })

  it('never echoes an origin that is not on the list', () => {
    const headers = corsHeadersFor('https://evil.example', [PAGES, LOCAL])
    expect(headers['Access-Control-Allow-Origin']).toBe(PAGES)
  })

  it('allows the headers supabase-js sends', () => {
    const allowed = corsHeadersFor(PAGES, [PAGES])['Access-Control-Allow-Headers'].toLowerCase()
    for (const header of ['authorization', 'apikey', 'content-type', 'x-client-info']) {
      expect(allowed).toContain(header)
    }
  })
})

describe('withCors', () => {
  it('answers the preflight request without calling the handler', async () => {
    const handler = vi.fn()
    const response = await withCors(handler, [PAGES])(
      new Request('https://example.com/fn', { method: 'OPTIONS', headers: { origin: PAGES } }),
    )
    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe(PAGES)
    expect(handler).not.toHaveBeenCalled()
  })

  it('adds the CORS headers to the handler response and keeps status and body', async () => {
    const handler = async () =>
      new Response(JSON.stringify({ error: 'nope' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json', 'Retry-After': '600' },
      })
    const response = await withCors(handler, [PAGES])(
      new Request('https://example.com/fn', { method: 'POST', headers: { origin: PAGES } }),
    )
    expect(response.status).toBe(429)
    expect(response.headers.get('access-control-allow-origin')).toBe(PAGES)
    expect(response.headers.get('retry-after')).toBe('600')
    expect(await response.json()).toEqual({ error: 'nope' })
  })
})
