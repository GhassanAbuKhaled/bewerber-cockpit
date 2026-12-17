/**
 * Edge Function entrypoint: wires the real dependencies into the pure handler.
 *
 * auth: 'publishable'  the public form may call it, but only with this
 *                      project's publishable key (keeps random scanners out).
 * supabaseAdmin        writes with the secret key, which exists only here on
 *                      the server. The browser role cannot insert applications.
 */
import { withSupabase } from '@supabase/server'
import { withCors } from '../_shared/cors.ts'
import { allowedOrigins, rateLimitSalt, startScoring, trustedIpHeader } from '../_shared/env.ts'
import { clientIp, hashIp } from '../_shared/http.ts'
import { handleSubmit } from './handler.ts'

export default {
  fetch: withCors(
    withSupabase({ auth: 'publishable', cors: 'disabled', errors: { detailed: false } }, (req, ctx) =>
      handleSubmit(req, {
        rateLimitKey: async (request) =>
          `submit:${await hashIp(clientIp(request, trustedIpHeader()), rateLimitSalt())}`,

        registerSubmission: async (rateLimitKey) => {
          const { data, error } = await ctx.supabaseAdmin.rpc('register_rate_limit_event', {
            p_bucket: rateLimitKey,
            // Per day, not per 10 minutes: one sender cannot use up the
            // global daily cap of AI calls in a few hours.
            p_max_per_bucket: 10,
            p_window: '24 hours',
          })
          if (error) throw new Error(`rate limit: ${error.message}`)
          return data === true
        },

        findActiveJob: async (jobId) => {
          const { data, error } = await ctx.supabaseAdmin
            .from('jobs')
            .select('id, client_id')
            .eq('id', jobId)
            .eq('is_active', true)
            .maybeSingle()
          if (error) throw new Error(`jobs: ${error.message}`)
          return data
        },

        insertApplication: async (application) => {
          const { data, error } = await ctx.supabaseAdmin.from('applications').insert(application).select('id').single()
          if (error) throw new Error(`applications: ${error.message}`)
          return data
        },

        triggerScoring: (applicationId) => startScoring(applicationId, 'application.created'),
        now: () => new Date(),
        log: (message) => console.log(`[submit-application] ${message}`),
      }),
    ),
    allowedOrigins(),
  ),
}
