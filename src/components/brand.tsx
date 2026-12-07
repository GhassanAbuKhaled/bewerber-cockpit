import { Link } from 'react-router'

/** Wordmark. A neutral demo name on purpose: no client branding. */
export function Brand({ to }: { to: string }) {
  return (
    <Link to={to} className="flex shrink-0 items-baseline gap-2 rounded-sm text-lg font-bold tracking-tight whitespace-nowrap">
      Bewerber-Cockpit
      <span className="rounded-sm bg-marker px-1.5 py-0.5 text-xs font-bold text-marker-ink">Demo</span>
    </Link>
  )
}
