/** Shown when the app was built without the Supabase settings. */
export function ConfigurationMissing() {
  return (
    <div className="mx-auto max-w-prose space-y-3 px-5 py-16">
      <h1 className="display text-3xl">Konfiguration fehlt</h1>
      <p className="leading-relaxed">
        Die Anwendung wurde ohne Supabase-Zugangsdaten gebaut. Setzen Sie <code>VITE_SUPABASE_URL</code> und{' '}
        <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> (siehe <code>.env.example</code>) und bauen Sie erneut.
      </p>
    </div>
  )
}
