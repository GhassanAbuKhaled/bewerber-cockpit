/** Public demo accounts with fictional data only (see supabase/seed.sql). */
export interface DemoLogin {
  key: 'klinik' | 'pflegeheim' | 'agentur'
  label: string
  hint: string
  email: string
  password: string
}

export const DEMO_LOGINS: readonly DemoLogin[] = [
  {
    key: 'klinik',
    label: 'Klinikum Möwenstein',
    hint: 'Krankenhaus in Hamburg',
    email: 'demo.klinik@example.com',
    password: 'Demo-Klinik-2026',
  },
  {
    key: 'pflegeheim',
    label: 'Seniorenzentrum Birkengrund',
    hint: 'Pflegeheim in Lübeck',
    email: 'demo.pflegeheim@example.com',
    password: 'Demo-Pflege-2026',
  },
  {
    key: 'agentur',
    label: 'Agentur',
    hint: 'Sieht Leads und Onboarding',
    email: 'demo.agentur@example.com',
    password: 'Demo-Agentur-2026',
  },
]

/** The facility the live demo opens with. */
export const LIVE_DEMO_LOGIN = DEMO_LOGINS[0]
