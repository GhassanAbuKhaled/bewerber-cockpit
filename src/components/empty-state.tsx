import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from 'cn'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  children?: ReactNode
  /** Usually one button: what to do next. */
  action?: ReactNode
  className?: string
}

/** An empty screen says what belongs here and how to get it there. */
export function EmptyState({ icon: Icon, title, children, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-14 text-center', className)}>
      <span className="flex size-14 items-center justify-center rounded-full border border-dashed border-petrol-300 text-petrol-700">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <h2 className="mt-4 font-display text-xl">{title}</h2>
      {children && <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** Something could not be loaded: say what, offer the retry. */
export function ErrorNote({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="rounded-xl border border-rust/30 bg-rust-soft p-4">
      <p className="font-medium text-rust">{children}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
