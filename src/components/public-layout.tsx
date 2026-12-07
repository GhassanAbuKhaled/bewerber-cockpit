import { Link, Outlet } from 'react-router'
import { Brand } from '@/components/brand'

export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-14 w-full max-w-2xl items-center justify-between px-4">
          <Brand to="/" />
          <Link to="/login" className="rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline">
            Für Einrichtungen
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t bg-card">
        <div className="mx-auto w-full max-w-2xl space-y-2 px-4 py-6 text-sm text-muted-foreground">
          <p>
            Dies ist eine Demo. Stellen, Einrichtungen und Bewerbungen sind frei erfunden. Bitte geben Sie
            keine echten personenbezogenen Daten ein.
          </p>
          <p>
            <Link to="/datenschutz" className="rounded-sm font-medium text-primary underline-offset-4 hover:underline">
              Datenschutzhinweise
            </Link>
          </p>
        </div>
      </footer>
    </div>
  )
}
