import { cn } from 'cn'
import { useState } from 'react'

const CLOCK = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' })

/** A phone drawn in CSS. Its screen is a real, working page: whatever is passed as children. */
export function PhoneFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  const [time] = useState(() => CLOCK.format(new Date()))

  return (
    <div
      className={cn(
        'relative w-[20.5rem] max-w-full shrink-0 rounded-[2.9rem] bg-petrol-950 p-2.5 shadow-phone ring-1 ring-white/15',
        className,
      )}
    >
      <div className="on-linen relative flex h-full flex-col overflow-clip rounded-[2.3rem] bg-linen text-foreground">
        <div
          className="relative flex h-9 shrink-0 items-center justify-between bg-petrol-900 px-6 text-xs font-semibold text-chalk"
          aria-hidden="true"
        >
          <span className="tabular">{time}</span>
          <span className="absolute top-2 left-1/2 h-5 w-[4.5rem] -translate-x-1/2 rounded-full bg-petrol-950" />
          <span className="flex items-end gap-1.5">
            <span className="flex items-end gap-0.5">
              <span className="h-1.5 w-[3px] rounded-[1px] bg-chalk" />
              <span className="h-2 w-[3px] rounded-[1px] bg-chalk" />
              <span className="h-2.5 w-[3px] rounded-[1px] bg-chalk" />
              <span className="h-3 w-[3px] rounded-[1px] bg-chalk/40" />
            </span>
            <span className="flex h-3 w-6 items-center rounded-[4px] border border-chalk/70 p-px">
              <span className="h-full w-3/4 rounded-[2px] bg-chalk" />
            </span>
          </span>
        </div>

        {children}

        <div className="flex h-5 shrink-0 items-center justify-center" aria-hidden="true">
          <span className="h-1 w-24 rounded-full bg-ink/25" />
        </div>
      </div>
    </div>
  )
}
