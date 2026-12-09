import { Link, Outlet } from 'react-router'
import { Brand } from '@/components/brand'
import { DemoBanner } from '@/components/demo-banner'

const NAV_LINK =
  'focus-ring rounded-md px-2 py-1.5 text-sm font-medium text-chalk-muted transition-colors hover:text-chalk'

export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <DemoBanner />
      <header className="on-petrol bg-petrol-900 text-chalk">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-5">
          <Brand to="/" />
          <nav aria-label="Seiten" className="flex items-center gap-1">
            <Link to="/live" className={`${NAV_LINK} hidden sm:block`}>
              Live-Demo
            </Link>
            <Link to="/stellen" className={`${NAV_LINK} hidden sm:block`}>
              Offene Stellen
            </Link>
            <Link to="/" className={NAV_LINK}>
              Für Einrichtungen
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>

      <footer className="border-t border-linen-300">
        <div className="mx-auto w-full max-w-5xl px-5 py-6 text-sm text-muted-foreground">
          <p className="max-w-prose">
            Dies ist eine Demo. Stellen, Einrichtungen und Bewerbungen sind frei erfunden. Bitte keine echten
            personenbezogenen Daten eingeben.
          </p>
          <p className="mt-2">
            <Link
              to="/datenschutz"
              className="focus-ring rounded-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Datenschutzhinweise
            </Link>
          </p>
        </div>
      </footer>
    </div>
  )
}

/** The petrol band under the header: one headline, one line of context. */
export function PageBand({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="on-petrol bg-petrol-900 text-chalk">
      <div className="mx-auto w-full max-w-5xl px-5 pt-8 pb-10">
        <h1 className="display max-w-2xl text-[2.25rem] sm:text-5xl">{title}</h1>
        {children && <div className="mt-3 max-w-xl text-lg leading-relaxed text-chalk-muted">{children}</div>}
      </div>
    </div>
  )
}
