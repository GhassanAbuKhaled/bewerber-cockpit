import { cn } from 'cn'
import { useId } from 'react'

interface ChoiceGroupProps<T extends string> {
  legend: string
  options: ReadonlyArray<{ value: T; label: string }>
  value: T | undefined
  onChange: (value: T) => void
  error?: string
  /** "row": options side by side (yes/no). "stack": one per line (longer lists). */
  layout?: 'row' | 'stack'
}

/**
 * One-tap choice built on native radio buttons: large touch targets for the
 * phone, full keyboard support and screen reader semantics for free.
 */
export function ChoiceGroup<T extends string>({
  legend,
  options,
  value,
  onChange,
  error,
  layout = 'row',
}: ChoiceGroupProps<T>) {
  const name = useId()
  const errorId = `${name}-error`

  return (
    <fieldset aria-describedby={error ? errorId : undefined} aria-invalid={error ? true : undefined}>
      <legend className="mb-2 text-base font-medium">{legend}</legend>
      <div className={cn('grid gap-2', layout === 'row' ? 'grid-cols-2' : 'grid-cols-1')}>
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'flex min-h-12 cursor-pointer items-center rounded-lg border border-input bg-card px-4 py-2 text-base',
              'has-checked:border-primary has-checked:bg-secondary has-checked:font-bold has-checked:text-secondary-foreground',
              'has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
              layout === 'row' && 'justify-center text-center',
              error && 'border-destructive',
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
            {option.label}
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  )
}
