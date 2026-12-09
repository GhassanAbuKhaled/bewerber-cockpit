/**
 * Edge Function entrypoint: wires the real dependencies into the pure handler.
 *
 * auth: 'user'      only a valid session of a logged-in user gets through.
 * ctx.supabase      runs with that user's token, so RLS decides which profile
 *                   the user may read: only their own.
 * ctx.supabaseAdmin used for the rate limit, which users may not write themselves.
 */
import { withSupabase } from '@supabase/server'
import { withCors } from '../_shared/cors.ts'
import { allowedOrigins, extractCustomerData } from '../_shared/env.ts'
import { handleExtract } from './handler.ts'

export default {
  fetch: withCors(
    withSupabase({ auth: 'user', cors: 'disabled', errors: { detailed: false } }, (req, ctx) =>
      handleExtract(req, {
        isAgencyUser: async () => {
          const userId = ctx.userClaims?.id
          if (!userId) return false
          const { data, error } = await ctx.supabase.from('profiles').select('role').eq('id', userId).maybeSingle()
          if (error) throw new Error(`profiles: ${error.message}`)
          return data?.role === 'agentur'
        },

        registerRun: async () => {
          const { data, error } = await ctx.supabaseAdmin.rpc('register_rate_limit_event', {
            p_bucket: `extract:${ctx.userClaims?.id ?? 'unknown-user'}`,
            p_max_per_bucket: 10,
          })
          if (error) throw new Error(`rate limit: ${error.message}`)
          return data === true
        },

        extract: (texts) => extractCustomerData(texts),
        log: (message) => console.log(`[extract-customer-data] ${message}`),
      }),
    ),
    allowedOrigins(),
  ),
}
