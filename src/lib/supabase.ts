import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
// The publishable key (formerly "anon key") is the only key the browser ever
// sees. It grants nothing by itself: grants and Row Level Security decide.
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** False when the build has no Supabase settings (see .env.example). */
export const isConfigured = Boolean(url && publishableKey)

const safeUrl = url ?? 'http://localhost:54321'
const safeKey = publishableKey ?? 'missing-key'

/**
 * Dashboard client: keeps the login session of a client user.
 * detectSessionInUrl is off because the HashRouter owns the URL fragment.
 */
export const supabase = createClient<Database>(safeUrl, safeKey, {
  auth: { detectSessionInUrl: false },
})

/**
 * Public client for the job list and the short application. It never carries
 * a session, so a visitor is always "anon", even if a dashboard user is
 * logged in in the same browser.
 */
export const publicSupabase = createClient<Database>(safeUrl, safeKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    storageKey: 'bewerber-cockpit-public',
  },
})
