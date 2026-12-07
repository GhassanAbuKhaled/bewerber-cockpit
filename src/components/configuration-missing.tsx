/** Shown when the app was built without the Supabase settings. */
export function ConfigurationMissing() {
  return (
    <div className="mx-auto max-w-prose space-y-3 px-4 py-16">
      <h1 className="text-2xl font-bold">Konfiguration fehlt</h1>
      <p>
        Die Anwendung wurde ohne Supabase-Zugangsdaten gebaut. Setzen Sie <code>VITE_SUPABASE_URL</code> und{' '}
        <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> (siehe <code>.env.example</code>) und bauen Sie erneut.
      </p>
    </div>
  )
}
