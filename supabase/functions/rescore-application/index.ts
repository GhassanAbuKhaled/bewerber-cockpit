/**
 * Edge Function entrypoint: wires the real dependencies into the pure handler.
 *
 * auth: 'user'      only a valid session of a logged-in user gets through.
 * ctx.supabase      runs with that user's token, so RLS decides whether the
 *                   application belongs to the user's client.
 * ctx.supabaseAdmin used for the one write dashboard users may not do themselves.
 */
import { withSupabase } from '@supabase/server'
import { withCors } from '../_shared/cors.ts'
import { allowedOrigins, startScoring } from '../_shared/env.ts'
import { handleRescore } from './handler.ts'

export default {
  fetch: withCors(
    withSupabase({ auth: 'user', cors: 'disabled', errors: { detailed: false } }, (req, ctx) =>
      handleRescore(req, {
        registerRescore: async () => {
          const { data, error } = await ctx.supabaseAdmin.rpc('register_rate_limit_event', {
            p_bucket: `rescore:${ctx.userClaims?.id ?? 'unknown-user'}`,
            p_max_per_bucket: 10,
          })
          if (error) throw new Error(`rate limit: ${error.message}`)
          return data === true
        },

        findOwnApplication: async (id) => {
          const { data, error } = await ctx.supabase
            .from('applications')
            .select('id, scoring_status')
            .eq('id', id)
            .maybeSingle()
          if (error) throw new Error(`applications: ${error.message}`)
          return data
        },

        setScoringStatus: async (id, status) => {
          const { error } = await ctx.supabaseAdmin
            .from('applications')
            .update({ scoring_status: status })
            .eq('id', id)
          if (error) throw new Error(`applications: ${error.message}`)
        },

        triggerScoring: (applicationId) => startScoring(applicationId, 'application.rescore'),
        log: (message) => console.log(`[rescore-application] ${message}`),
      }),
    ),
    allowedOrigins(),
  ),
}
