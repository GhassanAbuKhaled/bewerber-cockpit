import { describe, expect, it, vi } from 'vitest'
import { triggerScoring, WEBHOOK_SECRET_HEADER } from './scoring-webhook.ts'

const URL = 'https://n8n.example.com/webhook/bewerbung-bewerten'
const SECRET = 'test-secret'
const PAYLOAD = { applicationId: 'b0000000-0000-4000-8000-000000000001', event: 'application.created' } as const

describe('triggerScoring', () => {
  it('posts the application id with the secret header', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response('{"ok":true}', { status: 200 }))

    const result = await triggerScoring({ url: URL, secret: SECRET, fetchImpl }, PAYLOAD)

    expect(result).toEqual({ ok: true })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [calledUrl, init] = fetchImpl.mock.calls[0]
    expect(calledUrl).toBe(URL)
    expect(init?.method).toBe('POST')
    expect((init?.headers as Record<string, string>)[WEBHOOK_SECRET_HEADER]).toBe(SECRET)
  })

  it('sends no personal data, only the id and the event', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(null, { status: 200 }))

    await triggerScoring({ url: URL, secret: SECRET, fetchImpl }, PAYLOAD)

    const body = JSON.parse(fetchImpl.mock.calls[0][1]?.body as string)
    expect(body).toEqual({ event: 'application.created', application_id: PAYLOAD.applicationId })
  })

  it.each([
    ['the URL is missing', { url: undefined, secret: SECRET }],
    ['the secret is missing', { url: URL, secret: undefined }],
    ['the URL is empty', { url: '', secret: SECRET }],
  ])('does not call anything when %s', async (_label, config) => {
    const fetchImpl = vi.fn<typeof fetch>()

    const result = await triggerScoring({ ...config, fetchImpl }, PAYLOAD)

    expect(result).toMatchObject({ ok: false, reason: 'not_configured' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('reports "unreachable" when the tunnel or n8n is down, without throwing', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => {
      throw new TypeError('fetch failed')
    })

    const result = await triggerScoring({ url: URL, secret: SECRET, fetchImpl }, PAYLOAD)

    expect(result).toMatchObject({ ok: false, reason: 'unreachable' })
  })

  it.each([401, 404, 500, 530])('reports "rejected" when n8n answers with HTTP %i', async (status) => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response('nope', { status }))

    const result = await triggerScoring({ url: URL, secret: SECRET, fetchImpl }, PAYLOAD)

    expect(result).toMatchObject({ ok: false, reason: 'rejected' })
  })

  it('gives up after the timeout instead of blocking the applicant', async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
        }),
    )

    const started = Date.now()
    const result = await triggerScoring({ url: URL, secret: SECRET, fetchImpl, timeoutMs: 50 }, PAYLOAD)

    expect(result).toMatchObject({ ok: false, reason: 'unreachable' })
    expect(Date.now() - started).toBeLessThan(1000)
  })
})
