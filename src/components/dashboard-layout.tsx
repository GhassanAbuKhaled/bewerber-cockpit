import { cn } from 'cn'
import { LogOutIcon } from 'lucide-react'
import { domMax, LazyMotion } from 'motion/react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { Brand } from '@/components/brand'
import { CommandPalette } from '@/components/command-palette'
import { DemoBanner } from '@/components/demo-banner'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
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
    navigate('/', { replace: true })
  }

  const navClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'focus-ring relative flex h-11 items-center rounded-sm px-1 text-sm font-medium whitespace-nowrap transition-colors sm:h-14',
      'after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full',
      isActive ? 'text-chalk after:bg-honey' : 'text-chalk-muted hover:text-chalk',
    )

  return (
    <LazyMotion features={domMax} strict>
      <div className="flex min-h-dvh flex-col">
        <DemoBanner />
        {/* On a phone the areas get their own row under the brand, and the header scrolls away. */}
        <header className="on-petrol z-40 bg-petrol-900 text-chalk sm:sticky sm:top-0">
          <div className="mx-auto flex w-full max-w-[84rem] flex-wrap items-center gap-x-3 px-4 sm:flex-nowrap sm:gap-x-6">
            <Brand to="/dashboard" className="flex h-14 items-center" />

            <nav
              aria-label="Bereiche"
              className="scrollbar-none order-last flex w-full min-w-0 gap-5 overflow-x-auto border-t border-white/10 sm:order-none sm:w-auto sm:flex-1 sm:border-t-0"
            >
              {profile.data &&
                (isAgency ? (
                  <>
                    <NavLink to="/dashboard/leads" className={navClass}>
                      Leads
                    </NavLink>
                    <NavLink to="/dashboard/onboarding" className={navClass}>
                      Onboarding
                    </NavLink>
                    <NavLink to="/dashboard/kampagne" className={navClass}>
                      Kampagne
                    </NavLink>
                  </>
                ) : (
                  <NavLink to="/dashboard" className={navClass}>
                    Bewerbungen
                  </NavLink>
                ))}
              <NavLink to="/live" className={navClass}>
                Live-Demo
              </NavLink>
            </nav>

            <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:ml-0 sm:gap-3">
              <CommandPalette />
              {organisation && (
                <span className="hidden max-w-48 truncate text-sm text-chalk-muted lg:block">{organisation}</span>
              )}
              <Button variant="ghost-chalk" size="sm" className="px-2 md:px-3" onClick={signOut} aria-label="Abmelden">
                <LogOutIcon aria-hidden="true" />
                <span className="hidden md:inline">Abmelden</span>
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[84rem] flex-1 px-4 py-6 sm:py-8">
          {profile.isSuccess && !profile.data ? (
            <p role="alert" className="rounded-xl border border-linen-300 bg-card p-5">
              Ihr Zugang ist noch keiner Einrichtung zugeordnet. Bitte wenden Sie sich an Ihre Ansprechperson.
            </p>
          ) : (
            <Outlet />
          )}
        </main>
        <Toaster position="top-center" />
      </div>
    </LazyMotion>
  )
}
