import { cn } from 'cn'

/** Tabs in the campaign screens: a serif word, underlined when open (Radix Tabs). */
export const TAB_LIST = 'flex gap-5 border-b border-linen-300 sm:gap-7'

export const TAB_TRIGGER = cn(
  'focus-ring -mb-px flex cursor-pointer items-baseline gap-2 border-b-2 border-transparent pb-2.5 font-display text-[1.1875rem] text-ink-muted sm:text-[1.375rem] transition-colors duration-150 hover:text-foreground',
  'data-[state=active]:border-petrol-950 data-[state=active]:text-foreground',
)
