/**
 * cv-match: the public CV check. One CV + one job ad in, the trained model's
 * JSON answer out (Modal API, it-job-ads: scripts/api_modal.py, doc/14_backend.md).
 *
 * This file is pure logic. Everything it needs from the outside world
 * (database counters, Modal, clock, log) comes in through `CvMatchDeps`, so
 * the whole flow is unit-tested without a database. `index.ts` wires in the
 * real dependencies.
 *
 * action "match", checks in this order (cheapest first; nothing is counted
 * before the rate limit, and nothing reaches Modal before it):
 *   1. body     JSON, at most 200 KB
 *   2. fields   cv_text, job_title, job_description: text, not empty
 *   3. sizes    CV and job ad up to 15,000 characters each, title 300, 28,000 together
 *   4. limits   5 checks per visitor and 50 in total per day (Berlin calendar day)
 *   5. Modal    POST /match, 140 s at most (Supabase cuts a request at 150 s);
 *               its JSON goes back unchanged
 * A check that fails on the server side (model waking up, timeout, no valid
 * answer) is given back, so it does not use up one of the visitor's 5.
 *
 * action "warmup": wakes the GPU so that the first check is fast. At most once
 * per 5 minutes and 50 times a day, for all visitors together.
 *
 * Logs: one line per request with lengths, times and status codes. Never a
 * CV, a job ad, an answer, an IP address or its hash.
 */
import { corsHeaders as supabaseCorsHeaders } from '@supabase/supabase-js/cors'
import { json, type ParsedBody } from '../_shared/http.ts'

export const LIMITS = {
  maxBodyBytes: 200_000,
  maxDrainBytes: 1_000_000, // an oversized body is still read up to here before the 413 (see readBody)
  maxChars: { cv_text: 15_000, job_title: 300, job_description: 15_000 },
  maxTotalChars: 28_000,
  checksPerVisitor: 5,
  checksPerDay: 50,
  matchTimeoutMs: 140_000,
  warmupTimeoutMs: 25_000,
} as const

/** The GitHub Pages origin (all repository pages of the account) plus local development. */
export const PAGES_ORIGIN = 'https://ghassanabukhaled.github.io'
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/

export const INPUT_FIELDS = ['cv_text', 'job_title', 'job_description'] as const
export type MatchInput = Record<(typeof INPUT_FIELDS)[number], string>

const n = (value: number) => value.toLocaleString('en-US')

export const MESSAGES = {
  method_not_allowed: 'Please send a POST request.',
  invalid_request: 'The request could not be read.',
  missing_fields: 'Please paste the CV, the job title and the job ad.',
  too_long:
    `Please shorten the CV or the job ad. Each may have up to ${n(LIMITS.maxChars.cv_text)} characters ` +
    `(${n(LIMITS.maxTotalChars)} together), the job title up to ${n(LIMITS.maxChars.job_title)}.`,
  limit_ip: `You have used your ${LIMITS.checksPerVisitor} checks for today. Please come back tomorrow.`,
  limit_total: `This demo has reached its limit of ${LIMITS.checksPerDay} checks for today. Please come back tomorrow.`,
  waking_up: 'The matcher is waking up. This takes about 1–2 minutes. Please try again in a minute.',
  bad_answer: 'The matcher did not give a valid answer. Please try again.',
  warmup_failed: 'The matcher could not be woken up. The first check may take 1–2 minutes.',
  unavailable: 'The matcher is not available right now. Please try again later.',
  internal: 'Something went wrong on our side. Please try again later.',
  origin_not_allowed: 'This website may not use the matcher.',
} as const

export type ErrorCode = keyof typeof MESSAGES

const STATUS: Record<ErrorCode, number> = {
  method_not_allowed: 405,
  invalid_request: 400,
  missing_fields: 422,
  too_long: 413,
  limit_ip: 429,
  limit_total: 429,
  waking_up: 503,
  bad_answer: 502,
  warmup_failed: 502,
  unavailable: 503,
  internal: 500,
  origin_not_allowed: 403,
}

export type TakeResult = 'ok' | 'limit_ip' | 'limit_total'
export type WarmupDue = 'ok' | 'recent' | 'limit_warmup' | 'limit_total'

export type ModalReply =
  | { kind: 'reply'; status: number; body: unknown; requestId: string | null; ms: number }
  | { kind: 'timeout'; ms: number }
  | { kind: 'network'; ms: number; errorName: string }
  | { kind: 'not_configured'; ms: number }

export type ModalCall = (path: '/match' | '/warmup', payload: unknown, timeoutMs: number) => Promise<ModalReply>

/** Only numbers, codes and booleans: there is no field a text could go into. */
export type LogEntry = Record<string, string | number | boolean | null>

export interface CvMatchDeps {
  /** The visitor for the rate limit: "ip:<salted hash>", never the address itself. */
  visitorBucket(req: Request): Promise<string>
  /** Counts one check, unless the visitor or the day is over its limit. */
  takeCheck(bucket: string): Promise<TakeResult>
  /** Gives a check back that failed on the server side. */
  refundCheck(bucket: string): Promise<void>
  /** Whether the GPU may be woken now (and counts the wake-up if so). */
  warmupDue(): Promise<WarmupDue>
  modal: ModalCall
  now(): number
  log(entry: LogEntry): void
}

/** A database error. Its message holds only the function name and an error code, so it may be logged. */
export class DbError extends Error {
  name = 'DbError'
}

function problem(code: ErrorCode, extra: Record<string, unknown> = {}, headers: Record<string, string> = {}): Response {
  return json({ error: code, message: MESSAGES[code], ...extra }, STATUS[code], headers)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Seconds until the next midnight in Berlin, when the daily limits reset (±1 h on the two DST days). */
export function secondsUntilBerlinMidnight(nowMs: number): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(nowMs))
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  return Math.max(60, 86_400 - (part('hour') * 3600 + part('minute') * 60 + part('second')))
}

/**
 * Reads the JSON body, at most `maxBytes`. Unlike `readJson` in _shared/http.ts,
 * an oversized body is still read to the end (up to `drainBytes`) before the
 * 413: hosted Supabase sometimes never delivers an answer that is sent while the
 * request body is unread (2026-12-16: 4 of 8 such requests hung, one ended in a
 * 503 from the platform after minutes). The bytes over `maxBytes` are counted
 * and dropped, never kept. Only a body declared or found larger than
 * `drainBytes` is cut off unread; the page never sends one.
 */
export async function readBody(
  req: Request,
  maxBytes: number = LIMITS.maxBodyBytes,
  drainBytes: number = LIMITS.maxDrainBytes,
): Promise<ParsedBody> {
  const declared = Number(req.headers.get('content-length') ?? '')
  if (Number.isFinite(declared) && declared > drainBytes) return { ok: false, reason: 'too_large' }

  const reader = req.body?.getReader()
  if (!reader) return { ok: false, reason: 'invalid_json' }

  const decoder = new TextDecoder()
  let received = 0
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    received += value.byteLength
    if (received > drainBytes) {
      await reader.cancel()
      return { ok: false, reason: 'too_large' }
    }
    if (received <= maxBytes) text += decoder.decode(value, { stream: true })
  }
  if (received > maxBytes) return { ok: false, reason: 'too_large' }
  text += decoder.decode()

  try {
    return { ok: true, value: JSON.parse(text) }
  } catch {
    return { ok: false, reason: 'invalid_json' }
  }
}

type Fail = (code: ErrorCode, extra?: Record<string, unknown>, headers?: Record<string, string>) => Response

export async function handleCvMatch(req: Request, deps: CvMatchDeps): Promise<Response> {
  const start = deps.now()
  const entry: LogEntry = { action: null }
  const fail: Fail = (code, extra, headers) => {
    entry.code = code
    return problem(code, extra, headers)
  }

  let response: Response
  try {
    response = await route(req, deps, entry, fail)
  } catch (error) {
    // Only the type, and for database errors the function name and error code:
    // any other message could quote the input.
    entry.error = error instanceof DbError ? error.message : error instanceof Error ? error.name : 'unknown'
    response = fail('internal')
  }
  deps.log({ ...entry, status: response.status, ms: deps.now() - start })
  return response
}

async function route(req: Request, deps: CvMatchDeps, entry: LogEntry, fail: Fail): Promise<Response> {
  if (req.method !== 'POST') return fail('method_not_allowed', {}, { Allow: 'POST, OPTIONS' })

  const body = await readBody(req)
  if (!body.ok) return fail(body.reason === 'too_large' ? 'too_long' : 'invalid_request')
  const value = isRecord(body.value) ? body.value : {}

  if (value.action === 'warmup') {
    entry.action = 'warmup'
    return warmup(deps, entry, fail)
  }
  if (value.action === 'match') {
    entry.action = 'match'
    return match(req, value, deps, entry, fail)
  }
  return fail('invalid_request', { hint: 'Send {"action": "match", ...} or {"action": "warmup"}.' })
}

async function match(
  req: Request,
  value: Record<string, unknown>,
  deps: CvMatchDeps,
  entry: LogEntry,
  fail: Fail,
): Promise<Response> {
  const missing = INPUT_FIELDS.filter((field) => {
    const text = value[field]
    return typeof text !== 'string' || text.trim() === ''
  })
  if (missing.length > 0) return fail('missing_fields', { fields: missing })

  const input = Object.fromEntries(INPUT_FIELDS.map((field) => [field, value[field]])) as MatchInput
  entry.cv_chars = input.cv_text.length
  entry.title_chars = input.job_title.length
  entry.job_chars = input.job_description.length

  const tooLong = INPUT_FIELDS.filter((field) => input[field].length > LIMITS.maxChars[field])
  const together = input.cv_text.length + input.job_title.length + input.job_description.length
  if (tooLong.length > 0 || together > LIMITS.maxTotalChars) {
    return fail('too_long', { fields: tooLong, limits: { ...LIMITS.maxChars, together: LIMITS.maxTotalChars } })
  }

  const bucket = await deps.visitorBucket(req)
  const taken = await deps.takeCheck(bucket)
  if (taken !== 'ok') {
    return fail(taken, {}, { 'Retry-After': String(secondsUntilBerlinMidnight(deps.now())) })
  }

  const reply = await deps.modal('/match', input, LIMITS.matchTimeoutMs)
  noteReply(entry, reply)
  if (reply.kind === 'reply' && reply.status === 200 && isRecord(reply.body)) {
    return json(reply.body, 200, reply.requestId ? { 'X-Request-Id': reply.requestId } : {})
  }

  try {
    await deps.refundCheck(bucket)
  } catch (error) {
    entry.refund_error = error instanceof DbError ? error.message : 'unknown'
  }
  const code = failureCode(reply)
  if (code === 'too_long' && reply.kind === 'reply' && isRecord(reply.body)) {
    // Modal counts tokens: the texts were under the character limits but the prompt is too long.
    const numbers = Object.entries(reply.body).filter(
      ([key, number]) => (key === 'prompt_tokens' || key === 'max_prompt_tokens') && typeof number === 'number',
    )
    return fail('too_long', Object.fromEntries(numbers))
  }
  return fail(code, {}, code === 'waking_up' ? { 'Retry-After': '60' } : {})
}

/** What a failed Modal reply means for the visitor. */
export function failureCode(reply: ModalReply): ErrorCode {
  if (reply.kind === 'not_configured') return 'unavailable'
  if (reply.kind === 'timeout' || reply.kind === 'network') return 'waking_up'
  switch (reply.status) {
    case 200:
    case 502:
      return 'bad_answer'
    case 413:
      return 'too_long'
    case 422:
      return 'missing_fields'
    case 401:
    case 403:
      return 'unavailable' // wrong MODAL_API_KEY: our fault, not the visitor's
    case 503:
    case 504:
      return 'waking_up'
    default:
      return 'internal'
  }
}

async function warmup(deps: CvMatchDeps, entry: LogEntry, fail: Fail): Promise<Response> {
  const due = await deps.warmupDue()
  entry.warmup = due
  if (due !== 'ok') return json({ status: 'skipped', reason: due })

  const reply = await deps.modal('/warmup', {}, LIMITS.warmupTimeoutMs)
  noteReply(entry, reply)
  if (reply.kind === 'reply' && reply.status >= 200 && reply.status < 300) return json({ status: 'warming' })
  return fail('warmup_failed')
}

function noteReply(entry: LogEntry, reply: ModalReply): void {
  entry.modal = reply.kind === 'reply' ? reply.status : reply.kind
  entry.modal_ms = reply.ms
  if (reply.kind === 'reply' && reply.requestId) entry.request_id = reply.requestId
  if (reply.kind === 'network') entry.modal_error = reply.errorName
}

/**
 * The Modal API client. MODAL_API_URL and MODAL_API_KEY come from the Supabase
 * secrets. Never throws: a timeout or a network error is a result.
 */
export function modalClient(
  config: { url: string | undefined; key: string | undefined },
  fetchImpl: typeof fetch = fetch,
  now: () => number = Date.now,
): ModalCall {
  return async (path, payload, timeoutMs) => {
    const url = config.url?.trim().replace(/\/+$/, '')
    const key = config.key?.trim()
    if (!url || !key) return { kind: 'not_configured', ms: 0 }

    const start = now()
    try {
      const response = await fetchImpl(url + path, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      })
      const text = await response.text()
      let body: unknown = null
      try {
        body = JSON.parse(text)
      } catch {
        body = null
      }
      const requestId = response.headers.get('x-request-id')
      return {
        kind: 'reply',
        status: response.status,
        body,
        requestId: requestId && /^[0-9a-f]{1,32}$/.test(requestId) ? requestId : null,
        ms: now() - start,
      }
    } catch (error) {
      const name =
        error instanceof Error ? error.name : isRecord(error) && typeof error.name === 'string' ? error.name : 'unknown'
      if (name === 'TimeoutError' || name === 'AbortError') return { kind: 'timeout', ms: now() - start }
      return { kind: 'network', ms: now() - start, errorName: name }
    }
  }
}

// ---------------------------------------------------------------- CORS

export function isAllowedOrigin(origin: string): boolean {
  return origin === PAGES_ORIGIN || LOCAL_ORIGIN.test(origin)
}

export function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': supabaseCorsHeaders['Access-Control-Allow-Headers'],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Expose-Headers': 'Retry-After, X-Request-Id',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  }
  if (origin !== null && isAllowedOrigin(origin)) headers['Access-Control-Allow-Origin'] = origin
  return headers
}

/**
 * CORS for cv-match: only the GitHub Pages origin and localhost. A browser
 * request from any other website is refused before anything runs or is
 * counted. Requests without an Origin header (curl, servers) pass: CORS is a
 * browser rule, and the rate limit applies to them all the same.
 */
export function withCvMatchCors(
  handler: (req: Request) => Promise<Response>,
  log: (entry: LogEntry) => void,
): (req: Request) => Promise<Response> {
  return async (req) => {
    const origin = req.headers.get('origin')
    if (origin !== null && !isAllowedOrigin(origin)) {
      log({ action: null, code: 'origin_not_allowed', status: 403 })
      return problem('origin_not_allowed', {}, { Vary: 'Origin' })
    }
    const cors = corsHeaders(origin)
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

    const response = await handler(req)
    const merged = new Headers(response.headers)
    for (const [name, value] of Object.entries(cors)) merged.set(name, value)
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers: merged })
  }
}
