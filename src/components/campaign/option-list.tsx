import { cn } from 'cn'
import { CheckIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'

export interface OptionItem {
  value: string
  label: ReactNode
  /** A second, quieter line: the source, a length, a speaker. */
  meta?: ReactNode
}

/**
 * Pick one of several texts. Native radio buttons, so keyboard and screen
 * readers work; the whole card is the target.
 */
export function OptionList({
  legend,
  note,
  options,
  value,
  onChange,
  disabled,
  legendHidden,
}: {
  legend: string
  note?: ReactNode
  options: OptionItem[]
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  /** The open tab already names the list: the legend is for screen readers only. */
  legendHidden?: boolean
}) {
  const name = useId()
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className={legendHidden ? 'sr-only' : 'text-lg font-bold'}>{legend}</legend>
      {note && (
        <p className={cn('max-w-prose text-sm leading-relaxed text-muted-foreground', !legendHidden && 'mt-1')}>
          {note}
        </p>
      )}
      <div className="mt-3 grid gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'group flex cursor-pointer items-start gap-3 rounded-xl border border-linen-300 bg-card px-4 py-3 leading-snug transition-colors duration-150',
              'hover:border-petrol-600 has-checked:border-petrol-700 has-checked:bg-petrol-50 has-checked:ring-1 has-checked:ring-petrol-700',
              'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
              'has-disabled:cursor-default has-disabled:opacity-70 has-disabled:hover:border-linen-300',
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span
              aria-hidden="true"
              className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-input text-white transition-colors duration-150 group-has-checked:border-petrol-700 group-has-checked:bg-petrol-700"
            >
              <CheckIcon className="size-3.5 opacity-0 group-has-checked:opacity-100" strokeWidth={3} />
            </span>
            <span className="min-w-0">
              <span className="block">{option.label}</span>
              {option.meta && <span className="mt-1 block text-sm text-muted-foreground">{option.meta}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
