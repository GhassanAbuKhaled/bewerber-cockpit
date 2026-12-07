import { cn } from 'cn'
import { CheckIcon } from 'lucide-react'
import { useId, type Ref } from 'react'

interface ChoiceGroupProps<T extends string> {
  legend: string
  options: ReadonlyArray<{ value: T; label: string }>
  value: T | undefined
  onChange: (value: T) => void
  error?: string
  /** "row": options side by side (yes/no). "stack": one per line (longer lists). */
  layout?: 'row' | 'stack'
  /** Ref of the first radio, so the form can move the focus to a missing answer. */
  inputRef?: Ref<HTMLInputElement>
}

/**
 * One-tap choice built on native radio buttons: thumb-sized targets for the
 * phone, full keyboard support and screen reader semantics for free.
 */
export function ChoiceGroup<T extends string>({
  legend,
  options,
  value,
  onChange,
  error,
  layout = 'row',
  inputRef,
}: ChoiceGroupProps<T>) {
  const name = useId()
  const errorId = `${name}-error`

  return (
    <fieldset aria-describedby={error ? errorId : undefined} aria-invalid={error ? true : undefined}>
      <legend className="mb-2.5 text-base font-medium">{legend}</legend>
      <div className={cn('grid gap-2', layout === 'row' ? 'grid-cols-2' : 'grid-cols-1')}>
        {options.map((option, index) => (
          <label
            key={option.value}
            className={cn(
              'group flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-input bg-card px-4 py-2 text-base leading-snug transition-colors duration-150',
              'hover:border-petrol-600 has-checked:border-petrol-700 has-checked:bg-petrol-50 has-checked:text-petrol-900 has-checked:ring-1 has-checked:ring-petrol-700',
              'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
              error && 'border-destructive',
            )}
          >
            <input
              ref={index === 0 ? inputRef : undefined}
              type="radio"
              className="sr-only"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span
              aria-hidden="true"
              className="flex size-5 shrink-0 items-center justify-center rounded-full border border-input text-white transition-colors duration-150 group-has-checked:border-petrol-700 group-has-checked:bg-petrol-700"
            >
              <CheckIcon className="size-3.5 opacity-0 group-has-checked:opacity-100" strokeWidth={3} />
            </span>
            <span className="min-w-0 group-has-checked:font-medium">{option.label}</span>
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className="mt-2 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  )
}
