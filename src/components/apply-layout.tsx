import { cn } from 'cn'
import type { ComponentProps } from 'react'

/** Where the short application splits into two columns: Tailwind's `lg`. */
export const SPLIT_QUERY = '(min-width: 64rem)'

/** Below `lg` the job and the form share one column, as wide as a phone. */
export const COLUMN = 'mx-auto w-full max-w-md px-5'

/** From `lg` on: the job in the left half, in view while the form is scrolled. */
export const JOB_COLUMN_SPLIT = 'lg:sticky lg:top-0 lg:mx-0 lg:max-w-none lg:py-12 lg:pr-14 lg:pl-0'

/** From `lg` on: the form, its buttons and the thank-you in the right half. */
export const FORM_COLUMN_SPLIT = 'lg:mx-0 lg:max-w-none lg:pr-0 lg:pl-14'

/**
 * The short application on its own page. On a phone the job sits above the form;
 * from `lg` on the job takes the left half and the form the right one. The petrol
 * of the left half runs on from the header to the edge of the window, while both
 * columns stay in line with the header's content.
 */
export function ApplySplit({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div className="flex flex-1 flex-col lg:bg-[linear-gradient(to_right,var(--petrol-900)_50%,transparent_50%)]">
      <div
        className={cn(
          'flex flex-1 flex-col lg:mx-auto lg:grid lg:w-full lg:max-w-5xl lg:grid-cols-2 lg:px-5',
          className,
        )}
        {...props}
      />
    </div>
  )
}
