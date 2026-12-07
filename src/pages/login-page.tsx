import { Loader2Icon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'

/** Public demo accounts with fictional data only (see supabase/seed.sql). */
const DEMO_LOGINS = [
  { label: 'Klinikum Möwenstein', email: 'demo.klinik@example.com', password: 'Demo-Klinik-2026' },
  { label: 'Seniorenzentrum Birkengrund', email: 'demo.pflegeheim@example.com', password: 'Demo-Pflege-2026' },
  { label: 'Agentur (Leads)', email: 'demo.agentur@example.com', password: 'Demo-Agentur-2026' },
]

export function LoginPage() {
  const { session, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const target = (location.state as { from?: string } | null)?.from ?? '/dashboard'

  if (!loading && session) return <Navigate to={target} replace />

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
    <div className="mx-auto max-w-sm space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl leading-tight font-bold tracking-tight">Anmelden</h1>
        <p className="text-muted-foreground">Für Einrichtungen: Bewerbungen ansehen und bearbeiten.</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4 rounded-lg border bg-card p-4 sm:p-6">
        <div>
          <Label htmlFor="email" className="mb-2 text-base">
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
          <Label htmlFor="password" className="mb-2 text-base">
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
          <p role="alert" className="rounded-lg border border-destructive/40 bg-pen-red-soft p-3 font-medium text-pen-red">
            {error}
          </p>
        )}

        <Button type="submit" className="h-12 w-full text-base" disabled={pending}>
          {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
          Anmelden
        </Button>
      </form>

      <section aria-labelledby="demo-logins" className="space-y-3 rounded-lg border border-marker bg-marker-soft p-4">
        <div>
          <h2 id="demo-logins" className="font-bold text-marker-ink">
            Demo-Zugänge
          </h2>
          <p className="text-sm text-marker-ink">
            Zwei Einrichtungen mit erfundenen Bewerbungen. Jede sieht nur ihre eigenen. Die Agentur sieht nur Leads.
          </p>
        </div>
        <div className="grid gap-2">
          {DEMO_LOGINS.map((demo) => (
            <Button
              key={demo.email}
              type="button"
              variant="outline"
              className="h-12 justify-start border-marker-ink/30 bg-card px-4 text-base"
              disabled={pending}
              onClick={() => {
                setEmail(demo.email)
                setPassword(demo.password)
                void signIn(demo)
              }}
            >
              Als {demo.label} anmelden
            </Button>
          ))}
        </div>
      </section>
    </div>
  )
}
