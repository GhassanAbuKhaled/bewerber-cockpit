import { cn } from 'cn'
import { Link } from 'react-router'

/** The mark is the product's central image: a score ring, three quarters full. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-6', className)} aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.28" strokeWidth="3" />
      <circle
        cx="12"
        cy="12"
        r="9"
        fill="none"
        stroke="var(--honey)"
        strokeWidth="3"
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray="72 100"
        transform="rotate(-90 12 12)"
      />
    </svg>
  )
}

/** Wordmark. A neutral demo name on purpose: no client branding. */
export function Brand({ to, className }: { to: string; className?: string }) {
  return (
    <Link
      to={to}
      className={cn('focus-ring flex shrink-0 items-center gap-2.5 rounded-md whitespace-nowrap', className)}
    >
      <BrandMark />
      <span className="font-display text-[1.2rem] leading-none tracking-tight">Bewerber-Cockpit</span>
    </Link>
  )
}
