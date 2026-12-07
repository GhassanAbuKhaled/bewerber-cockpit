import { LogOutIcon } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { Brand } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth-context'
import { useProfile } from '@/lib/queries'
import { supabase } from '@/lib/supabase'

export function DashboardLayout() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const profile = useProfile(session?.user.id)
  const isAgency = profile.data?.role === 'agentur'
  const organisation = isAgency ? 'Agentur' : profile.data?.client?.name

  async function signOut() {
    await supabase.auth.signOut()
    navigate('/login', { replace: true })
  }

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-sm border-b-2 px-1 py-3 text-sm font-medium ${
      isActive ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
    }`

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-3 px-4">
          <Brand to="/dashboard" />
          <div className="flex min-w-0 items-center gap-2">
            {organisation && <span className="truncate text-sm font-medium">{organisation}</span>}
            {/* On a phone the label gives way to the organisation's name. */}
            <Button variant="ghost" size="sm" onClick={signOut} aria-label="Abmelden">
              <LogOutIcon aria-hidden="true" />
              <span className="hidden sm:inline">Abmelden</span>
            </Button>
          </div>
        </div>
        {isAgency && (
          <nav aria-label="Bereiche" className="mx-auto flex w-full max-w-6xl gap-5 px-4">
            <NavLink to="/dashboard/leads" className={navClass}>
              Leads
            </NavLink>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {profile.isSuccess && !profile.data ? (
          <p role="alert" className="rounded-lg border bg-card p-4">
            Ihr Zugang ist noch keiner Einrichtung zugeordnet. Bitte wenden Sie sich an Ihre Ansprechperson.
          </p>
        ) : (
          <Outlet />
        )}
      </main>
    </div>
  )
}
