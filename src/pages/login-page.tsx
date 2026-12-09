import { BriefcaseBusinessIcon, HospitalIcon, HouseIcon, Loader2Icon, RadioIcon, type LucideIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth-context'
import { DEMO_LOGINS, type DemoLogin } from '@/lib/demo-logins'
import { supabase } from '@/lib/supabase'

const DEMO_ICONS: Record<DemoLogin['key'], LucideIcon> = {
  klinik: HospitalIcon,
  pflegeheim: HouseIcon,
  agentur: BriefcaseBusinessIcon,
}

export function LoginPage() {
  const { session, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const target = (location.state as { from?: string } | null)?.from ?? '/dashboard'
  // Signed in already, or just now: the page stays as it is, busy, until the cockpit has loaded.
  const signedIn = !loading && Boolean(session)
  const busy = pending || signedIn

  async function signIn(credentials: { email: string; password: string }) {
    setPending(true)
    setError(null)
    const { error: signInError } = await supabase.auth.signInWithPassword(credentials)
    setPending(false)
    if (signInError) {
      setError(
        signInError.status === 400
          ? 'E-Mail-Adresse oder Passwort stimmen nicht.'
          : 'Die Anmeldung ist gerade nicht möglich. Bitte versuchen Sie es erneut.',
      )
      return
    }
    navigate(target, { replace: true })
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void signIn({ email: email.trim(), password })
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-x-16 gap-y-10 px-5 py-10 md:grid-cols-2 md:py-16">
      {/* Keyed by visit: coming back here while the cockpit is still loading forwards again. */}
      {signedIn && <Navigate key={location.key} to={target} replace />}
      <div>
        <h1 className="display text-4xl sm:text-5xl">Anmelden</h1>
        <p className="mt-3 text-lg text-muted-foreground">Für Einrichtungen: Bewerbungen ansehen und bearbeiten.</p>

        <form onSubmit={onSubmit} className="mt-8 space-y-5">
          <div>
            <Label htmlFor="email" className="mb-2 block text-base">
              E-Mail-Adresse
            </Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              required
              className="h-12 text-base md:text-base"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="password" className="mb-2 block text-base">
              Passwort
            </Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              className="h-12 text-base md:text-base"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-rust/30 bg-rust-soft p-3.5 font-medium text-rust">
              {error}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy && <Loader2Icon className="animate-spin" aria-hidden="true" />}
            Anmelden
          </Button>
        </form>
      </div>

      <div className="space-y-4 md:self-start">
        <section aria-labelledby="demo-logins" className="rounded-2xl bg-honey-soft p-5 sm:p-7">
          <h2 id="demo-logins" className="display text-2xl text-honey-ink">
            Demo-Zugänge
          </h2>
          <p className="mt-2 leading-relaxed text-honey-ink">
            Zwei Einrichtungen mit erfundenen Bewerbungen. Jede sieht nur ihre eigenen. Die Agentur sieht Leads und das
            Onboarding.
          </p>
          <div className="mt-5 grid gap-2.5">
            {DEMO_LOGINS.map((demo) => {
              const Icon = DEMO_ICONS[demo.key]
              return (
                <button
                  key={demo.key}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEmail(demo.email)
                    setPassword(demo.password)
                    void signIn(demo)
                  }}
                  className="focus-ring flex cursor-pointer items-center gap-3.5 rounded-xl border border-honey-ink/15 bg-card p-3.5 text-left transition-colors duration-150 hover:border-petrol-600 disabled:pointer-events-none disabled:opacity-60"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-petrol-50 text-petrol-700">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold">Als {demo.label} anmelden</span>
                    <span className="block text-sm text-muted-foreground">{demo.hint}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        {/* The start page is the login. The live demo needs no account, so it gets its own way in. */}
        <Link
          to="/live"
          className="on-petrol focus-ring flex items-center gap-3.5 rounded-2xl bg-petrol-900 p-5 text-chalk transition-colors duration-150 hover:bg-petrol-800 sm:px-7"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-honey text-petrol-950">
            <RadioIcon className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold">Live-Demo öffnen</span>
            <span className="block text-sm text-chalk-muted">
              Ohne Anmeldung: am Handy bewerben und zusehen, wie die Bewerbung im Cockpit ankommt.
            </span>
          </span>
        </Link>
      </div>
    </div>
  )
}
