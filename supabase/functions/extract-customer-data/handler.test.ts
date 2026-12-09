import { describe, expect, it, vi } from 'vitest'
import type { CustomerData } from '../_shared/customer-data.ts'
import type { ExtractResult } from '../_shared/customer-data-webhook.ts'
import { handleExtract, type ExtractDeps } from './handler.ts'

const TEXTS = {
  fragebogen: 'Name der Einrichtung: Haus Beispiel',
  transkript: 'Anna: Unter uns, drei haben gekündigt.',
}

const DATA: CustomerData = {
  felder: [
    {
      key: 'einrichtung_name',
      gruppe: 'Einrichtung',
      name: 'Name',
      liste: false,
      verwendung: 'Landingpage: Überschrift.',
      status: 'belegt',
      markiert: false,
      angaben: [
        {
          wert: 'Haus Beispiel',
          quelle: 'Fragebogen',
          zitat: 'Name der Einrichtung: Haus Beispiel',
          anzeige: 'Haus Beispiel',
          zitat_gefunden: true,
        },
      ],
    },
  ],
  offene_punkte: [],
  quellen: { Fragebogen: TEXTS.fragebogen, Gespräch: TEXTS.transkript },
}

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request('https://example.com/functions/v1/extract-customer-data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

function createDeps(overrides: Partial<ExtractDeps> = {}) {
  const logs: string[] = []
  const calls: string[] = []
  const deps: ExtractDeps = {
    isAgencyUser: vi.fn(async () => {
      calls.push('role')
      return true
    }),
    registerRun: vi.fn(async () => {
      calls.push('limit')
      return true
    }),
    extract: vi.fn(async (): Promise<ExtractResult> => {
      calls.push('extract')
      return { ok: true, data: DATA }
    }),
    log: (message) => logs.push(message),
    ...overrides,
  }
  return { deps, logs, calls }
}

const failing = (result: ExtractResult) => vi.fn(async () => result)

describe('extract-customer-data', () => {
  it('hands both texts to the workflow and returns its checked answer', async () => {
    const { deps } = createDeps()

    const response = await handleExtract(post(TEXTS), deps)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(DATA)
    expect(deps.extract).toHaveBeenCalledExactlyOnceWith(TEXTS)
  })

  it('checks the role first, then the rate limit, and only then asks the AI', async () => {
    const { deps, calls } = createDeps()

    await handleExtract(post(TEXTS), deps)

    expect(calls).toEqual(['role', 'limit', 'extract'])
  })

  it('passes on the two texts only, trimmed', async () => {
    const { deps } = createDeps()

    await handleExtract(
      post({ fragebogen: `  ${TEXTS.fragebogen}\n`, transkript: TEXTS.transkript, rolle: 'agentur' }),
      deps,
    )

    expect(deps.extract).toHaveBeenCalledExactlyOnceWith(TEXTS)
  })

  it('refuses a user who is not agency staff, without counting a run or asking the AI', async () => {
    const { deps } = createDeps({ isAgencyUser: vi.fn(async () => false) })

    const response = await handleExtract(post(TEXTS), deps)

    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ error: 'forbidden' })
    expect(deps.registerRun).not.toHaveBeenCalled()
    expect(deps.extract).not.toHaveBeenCalled()
  })

  it('stops a user who is over the rate limit before the AI call', async () => {
    const { deps } = createDeps({ registerRun: vi.fn(async () => false) })

    const response = await handleExtract(post(TEXTS), deps)

    expect(response.status).toBe(429)
    expect(response.headers.get('Retry-After')).toBe('600')
    expect(deps.extract).not.toHaveBeenCalled()
  })

  it.each([
    ['the questionnaire is missing', { transkript: TEXTS.transkript }, 'Fragebogen'],
    ['the questionnaire is only spaces', { fragebogen: '   ', transkript: TEXTS.transkript }, 'Fragebogen'],
    ['the transcript is missing', { fragebogen: TEXTS.fragebogen }, 'Transkript'],
    ['a text is not a text', { fragebogen: TEXTS.fragebogen, transkript: 42 }, 'Transkript'],
    ['a text is longer than 20,000 characters', { fragebogen: 'a'.repeat(20_001), transkript: 'b' }, 'zu lang'],
  ])('says in German what is wrong when %s', async (_label, body, hint) => {
    const { deps } = createDeps()

    const response = await handleExtract(post(body), deps)

    expect(response.status).toBe(400)
    const answer = (await response.json()) as { error: string; message: string }
    expect(answer.error).toBe('invalid_request')
    expect(answer.message).toContain(hint)
    expect(deps.isAgencyUser).not.toHaveBeenCalled()
    expect(deps.extract).not.toHaveBeenCalled()
  })

  it('rejects a body that is not JSON', async () => {
    const { deps } = createDeps()

    const response = await handleExtract(post('fragebogen=abc'), deps)

    expect(response.status).toBe(400)
    expect(deps.extract).not.toHaveBeenCalled()
  })

  it('rejects a body that is far too large before reading it', async () => {
    const { deps } = createDeps()

    const response = await handleExtract(post(TEXTS, { 'Content-Length': '5000000' }), deps)

    expect(response.status).toBe(413)
    expect(deps.extract).not.toHaveBeenCalled()
  })

  it('only answers POST', async () => {
    const { deps } = createDeps()

    const response = await handleExtract(new Request('https://example.com/functions/v1/extract-customer-data'), deps)

    expect(response.status).toBe(405)
    expect(response.headers.get('Allow')).toBe('POST')
  })

  it('passes "Manuell prüfen" on to the page, with the reason of the workflow', async () => {
    const { deps } = createDeps({
      extract: failing({ ok: false, reason: 'manual_review', message: 'Manuell prüfen: Die Antwort ist kein JSON.' }),
    })

    const response = await handleExtract(post(TEXTS), deps)

    expect(response.status).toBe(422)
    expect(await response.json()).toEqual({
      error: 'manual_review',
      message: 'Manuell prüfen: Die Antwort ist kein JSON.',
    })
  })

  it('asks for shorter texts when the connection to n8n refuses their size', async () => {
    const { deps, logs } = createDeps({ extract: failing({ ok: false, reason: 'too_large' }) })

    const response = await handleExtract(post(TEXTS), deps)

    expect(response.status).toBe(413)
    expect(await response.json()).toMatchObject({ error: 'too_large' })
    expect(logs).toEqual([])
  })

  it('does not show an answer that has the wrong shape', async () => {
    const { deps } = createDeps({
      extract: failing({ ok: false, reason: 'invalid_answer', detail: 'unexpected shape at felder' }),
    })

    const response = await handleExtract(post(TEXTS), deps)

    expect(response.status).toBe(502)
    expect(await response.json()).toMatchObject({ error: 'invalid_answer' })
  })

  it.each(['not_configured', 'unreachable', 'rejected'] as const)(
    'says the extraction is unavailable when the call ends as "%s"',
    async (reason) => {
      const { deps } = createDeps({ extract: failing({ ok: false, reason, detail: 'n8n answered with HTTP 401' }) })

      const response = await handleExtract(post(TEXTS), deps)

      expect(response.status).toBe(503)
      const answer = (await response.json()) as { error: string; message: string }
      expect(answer.error).toBe('extraction_unavailable')
      // The technical reason is for the log, not for the page.
      expect(answer.message).not.toMatch(/n8n|401/)
    },
  )

  it('logs why a call failed, but never the texts', async () => {
    const { deps, logs } = createDeps({
      extract: failing({ ok: false, reason: 'unreachable', detail: 'TypeError: fetch failed' }),
    })

    await handleExtract(post(TEXTS), deps)

    expect(logs).toEqual(['extraction failed: unreachable (TypeError: fetch failed)'])
    expect(logs.join(' ')).not.toMatch(/Haus Beispiel|gekündigt/)
  })

  it('answers with an error instead of crashing when the workflow call throws', async () => {
    const { deps } = createDeps({
      extract: vi.fn(async () => {
        throw new Error('boom')
      }),
    })

    const response = await handleExtract(post(TEXTS), deps)

    expect(response.status).toBe(503)
  })

  it('answers with an error instead of crashing when the database is down', async () => {
    const { deps, logs } = createDeps({
      isAgencyUser: vi.fn(async () => {
        throw new Error('connection refused')
      }),
    })

    const response = await handleExtract(post(TEXTS), deps)

    expect(response.status).toBe(500)
    expect(await response.json()).toMatchObject({ error: 'server_error' })
    expect(logs).toEqual(['extraction failed: connection refused'])
    expect(deps.extract).not.toHaveBeenCalled()
  })
})
