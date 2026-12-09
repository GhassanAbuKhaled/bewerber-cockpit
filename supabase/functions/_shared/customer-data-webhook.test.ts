import { describe, expect, it, vi } from 'vitest'
import type { CustomerData } from './customer-data.ts'
import { customerDataWebhookUrl, requestCustomerData } from './customer-data-webhook.ts'
import { WEBHOOK_SECRET_HEADER } from './scoring-webhook.ts'

const SCORING_URL = 'https://n8n.example.com/webhook/bewerbung-bewerten'
const URL_OF_WORKFLOW = 'https://n8n.example.com/webhook/kundendaten-auslesen'
const SECRET = 'test-secret'
const TEXTS = { fragebogen: 'Name der Einrichtung: Haus Beispiel', transkript: 'Anna: Wir zahlen 3.000 Euro.' }

/** The smallest answer the workflow could give: one field, proven by one quote. */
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

const answerWith = (body: unknown, status = 200) =>
  vi.fn<typeof fetch>(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }))

const config = (fetchImpl: typeof fetch) => ({ url: undefined, scoringUrl: SCORING_URL, secret: SECRET, fetchImpl })

describe('customerDataWebhookUrl', () => {
  it('is the neighbour of the scoring webhook on the same n8n', () => {
    expect(customerDataWebhookUrl({ url: undefined, scoringUrl: SCORING_URL })).toBe(URL_OF_WORKFLOW)
    expect(
      customerDataWebhookUrl({ url: '', scoringUrl: 'http://host.docker.internal:5678/webhook/bewerbung-bewerten' }),
    ).toBe('http://host.docker.internal:5678/webhook/kundendaten-auslesen')
  })

  it('is its own URL when one is set', () => {
    const own = 'https://other.example.com/webhook/kundendaten'
    expect(customerDataWebhookUrl({ url: own, scoringUrl: SCORING_URL })).toBe(own)
  })

  it('is missing when nothing usable is configured', () => {
    expect(customerDataWebhookUrl({ url: undefined, scoringUrl: undefined })).toBeNull()
    expect(customerDataWebhookUrl({ url: undefined, scoringUrl: 'not a url' })).toBeNull()
  })
})

describe('requestCustomerData', () => {
  it('posts both texts with the secret header and returns the checked data', async () => {
    const fetchImpl = answerWith(DATA)

    const result = await requestCustomerData(config(fetchImpl), TEXTS)

    expect(result).toEqual({ ok: true, data: DATA })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [calledUrl, init] = fetchImpl.mock.calls[0]
    expect(calledUrl).toBe(URL_OF_WORKFLOW)
    expect(init?.method).toBe('POST')
    expect((init?.headers as Record<string, string>)[WEBHOOK_SECRET_HEADER]).toBe(SECRET)
    expect(JSON.parse(init?.body as string)).toEqual(TEXTS)
  })

  it('sends nothing but the two texts, whatever else the caller passed', async () => {
    const fetchImpl = answerWith(DATA)

    await requestCustomerData(config(fetchImpl), { ...TEXTS, user: 'someone' } as typeof TEXTS)

    expect(Object.keys(JSON.parse(fetchImpl.mock.calls[0][1]?.body as string))).toEqual(['fragebogen', 'transkript'])
  })

  it.each([
    ['no URL is configured', { url: undefined, scoringUrl: undefined, secret: SECRET }],
    ['the secret is missing', { url: undefined, scoringUrl: SCORING_URL, secret: undefined }],
  ])('does not call anything when %s', async (_label, incomplete) => {
    const fetchImpl = vi.fn<typeof fetch>()

    const result = await requestCustomerData({ ...incomplete, fetchImpl }, TEXTS)

    expect(result).toMatchObject({ ok: false, reason: 'not_configured' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('passes on the workflow\'s "Manuell prüfen" with its reason', async () => {
    const fetchImpl = answerWith(
      { error: 'manuell_pruefen', message: 'Manuell prüfen: Die Antwort ist kein JSON.' },
      422,
    )

    const result = await requestCustomerData(config(fetchImpl), TEXTS)

    expect(result).toEqual({
      ok: false,
      reason: 'manual_review',
      message: 'Manuell prüfen: Die Antwort ist kein JSON.',
    })
  })

  it('keeps that reason short and never leaves it empty', async () => {
    const long = await requestCustomerData(config(answerWith({ message: 'x'.repeat(5000) }, 422)), TEXTS)
    const none = await requestCustomerData(config(answerWith('', 422)), TEXTS)

    expect(long).toMatchObject({ reason: 'manual_review' })
    expect((long as { message: string }).message).toHaveLength(500)
    expect(none).toEqual({ ok: false, reason: 'manual_review', message: 'Manuell prüfen.' })
  })

  it('says so when the proxy in front of n8n refuses the size of the texts', async () => {
    const result = await requestCustomerData(config(answerWith('', 413)), TEXTS)

    expect(result).toEqual({ ok: false, reason: 'too_large' })
  })

  it.each([401, 404, 500])('reports "rejected" when n8n answers with %i', async (status) => {
    const result = await requestCustomerData(config(answerWith({ error: 'x' }, status)), TEXTS)

    expect(result).toEqual({ ok: false, reason: 'rejected', detail: `n8n answered with HTTP ${status}` })
  })

  it.each([
    ['a page instead of JSON', '<html><body>Workflow started</body></html>'],
    ['an empty object', {}],
    ['data without the original texts', { felder: DATA.felder, offene_punkte: [] }],
    ['a field with an unknown status', { ...DATA, felder: [{ ...DATA.felder[0], status: 'geraten' }] }],
    [
      'an entry from an unknown source',
      { ...DATA, felder: [{ ...DATA.felder[0], angaben: [{ ...DATA.felder[0].angaben[0], quelle: 'Internet' }] }] },
    ],
  ])('does not pass on %s', async (_label, body) => {
    const result = await requestCustomerData(config(answerWith(body)), TEXTS)

    expect(result).toMatchObject({ ok: false, reason: 'invalid_answer' })
  })

  it('does not put the answer itself into the reason it reports', async () => {
    const result = await requestCustomerData(config(answerWith({ ...DATA, quellen: { Fragebogen: 'geheim' } })), TEXTS)

    expect(result).toEqual({ ok: false, reason: 'invalid_answer', detail: 'unexpected shape at quellen.Gespräch' })
  })

  it('reports "unreachable" when the tunnel or n8n is down, without throwing', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => {
      throw new TypeError('fetch failed')
    })

    const result = await requestCustomerData(config(fetchImpl), TEXTS)

    expect(result).toEqual({ ok: false, reason: 'unreachable', detail: 'TypeError: fetch failed' })
  })

  it('gives up after the timeout instead of waiting for ever', async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
        }),
    )

    const result = await requestCustomerData({ ...config(fetchImpl), timeoutMs: 20 }, TEXTS)

    expect(result).toMatchObject({ ok: false, reason: 'unreachable' })
  })
})
