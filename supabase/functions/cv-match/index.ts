/**
 * Edge Function entrypoint: wires the real dependencies into the pure handler.
 *
 * auth: 'publishable'  the public page may call it, but only with this
 *                      project's publishable key (keeps random scanners out).
 * supabaseAdmin        counts checks in cv_match_usage with the secret key,
 *                      which exists only here on the server.
 * MODAL_API_URL, MODAL_API_KEY   Supabase secrets, never in git.
 */
import { withSupabase } from '@supabase/server'
import { rateLimitSalt, trustedIpHeader } from '../_shared/env.ts'
import { clientIp, hashIp } from '../_shared/http.ts'
import {
  DbError,
  handleCvMatch,
  modalClient,
  withCvMatchCors,
  type LogEntry,
  type TakeResult,
  type WarmupDue,
} from './handler.ts'

const modal = modalClient({ url: Deno.env.get('MODAL_API_URL'), key: Deno.env.get('MODAL_API_KEY') })
const log = (entry: LogEntry) => console.log(JSON.stringify({ fn: 'cv-match', ...entry }))

export default {
  fetch: withCvMatchCors(
    withSupabase({ auth: 'publishable', cors: 'disabled', errors: { detailed: false } }, (req, ctx) =>
      handleCvMatch(req, {
        visitorBucket: async (request) => `ip:${await hashIp(clientIp(request, trustedIpHeader()), rateLimitSalt())}`,

        takeCheck: async (bucket) => {
          const { data, error } = await ctx.supabaseAdmin.rpc('cv_match_take', { p_ip_bucket: bucket })
          if (error) throw new DbError(`cv_match_take: ${error.code}`)
          return data as TakeResult
        },

        refundCheck: async (bucket) => {
          const { error } = await ctx.supabaseAdmin.rpc('cv_match_refund', { p_ip_bucket: bucket })
          if (error) throw new DbError(`cv_match_refund: ${error.code}`)
        },

        warmupDue: async () => {
          const { data, error } = await ctx.supabaseAdmin.rpc('cv_match_warmup_due')
          if (error) throw new DbError(`cv_match_warmup_due: ${error.code}`)
          return data as WarmupDue
        },

        modal,
        now: () => Date.now(),
        log,
      }),
    ),
    log,
  ),
}
