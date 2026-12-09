import { zodResolver } from '@hookform/resolvers/zod'
import { cn } from 'cn'
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, Loader2Icon, MinusIcon, PlusIcon, SendIcon } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Controller, useForm, useWatch, type FieldErrors } from 'react-hook-form'
import { Link } from 'react-router'
import {
  applicationSchema,
  EMPLOYMENT_TYPE_LABELS,
  EMPLOYMENT_TYPES,
  JOB_GROUP_LABELS,
  JOB_GROUPS,
  MESSAGE_MAX_LENGTH,
  type ApplicationFormValues,
  type ApplicationInput,
  type JobGroup,
} from '@shared/application-schema.ts'
import { COLUMN, FORM_COLUMN_SPLIT, SPLIT_QUERY } from '@/components/apply-layout'
import { ChoiceGroup } from '@/components/choice-group'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { addDays, toIsoDate } from '@/lib/format'
import { informal } from '@/lib/informal'
import { FunctionCallError, useSubmitApplication, type PublicJob } from '@/lib/queries'
import type { SampleApplicant } from '@/lib/sample-applicants'

const YES_NO = [
  { value: 'ja', label: 'Ja' },
  { value: 'nein', label: 'Nein' },
] as const

const JOB_GROUP_OPTIONS = JOB_GROUPS.map((value) => ({ value, label: JOB_GROUP_LABELS[value] }))
const EMPLOYMENT_OPTIONS = EMPLOYMENT_TYPES.map((value) => ({
  value,
  label: EMPLOYMENT_TYPE_LABELS[value],
}))

type FieldName = keyof ApplicationFormValues

/**
 * One topic per step. The easy taps come first and the contact details last:
 * whoever has answered two screens is far more likely to finish the third.
 */
const STEPS: ReadonlyArray<{ title: string; fields: readonly FieldName[] }> = [
  { title: 'Dein Beruf', fields: ['job_group', 'has_nursing_exam', 'experience_years'] },
  { title: 'Dein Start', fields: ['employment_type', 'has_drivers_license', 'earliest_start'] },
  { title: 'Dein Kontakt', fields: ['first_name', 'last_name', 'phone', 'email', 'message', 'consent'] },
]
const LAST_STEP = STEPS.length - 1

const FIELD_CLASS = 'h-14 rounded-xl px-4 text-base md:text-base'

const STEP_MOTION = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 28 }),
  center: { opacity: 1, x: 0 },
  exit: (direction: number) => ({ opacity: 0, x: direction * -28 }),
}

function toYesNo(value: boolean | undefined) {
  return value === undefined ? undefined : value ? 'ja' : 'nein'
}

function stepOfFirstError(errors: FieldErrors<ApplicationFormValues>): number {
  const index = STEPS.findIndex((step) => step.fields.some((field) => errors[field]))
  return index === -1 ? LAST_STEP : index
}

function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (!message) return null
  return (
    <p id={id} className="mt-2 text-sm font-medium text-destructive">
      {informal(message)}
    </p>
  )
}

/** A text input that answers while the applicant types: a check when it is fine, the reason when it is not. */
function TextField({
  id,
  label,
  error,
  valid,
  hint,
  children,
}: {
  id: string
  label: ReactNode
  error: string | undefined
  valid: boolean
  hint?: string
  children: ReactNode
}) {
  return (
    <div>
      <Label htmlFor={id} className="mb-2 block text-base leading-snug">
        {label}
      </Label>
      <div className="relative">
        {children}
        {valid && (
          <CheckIcon
            className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-moss"
            strokeWidth={2.5}
            aria-hidden="true"
          />
        )}
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-2 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  )
}

function Progress({ step }: { step: number }) {
  return (
    <div
      role="progressbar"
      aria-label="Fortschritt der Bewerbung"
      aria-valuemin={1}
      aria-valuemax={STEPS.length}
      aria-valuenow={step + 1}
      aria-valuetext={`Schritt ${step + 1} von ${STEPS.length}: ${STEPS[step].title}`}
    >
      <div className="flex gap-1.5" aria-hidden="true">
        {STEPS.map((item, index) => (
          <span key={item.title} className="h-1.5 flex-1 overflow-hidden rounded-full bg-linen-300">
            <span
              className={cn(
                'block h-full origin-left rounded-full bg-petrol-700 transition-transform duration-300 ease-out',
                index <= step ? 'scale-x-100' : 'scale-x-0',
              )}
            />
          </span>
        ))}
      </div>
      <p className="tabular mt-2.5 text-sm text-muted-foreground" aria-hidden="true">
        Schritt {step + 1} von {STEPS.length}
      </p>
    </div>
  )
}

/** Heading of a step. Takes the focus after "Weiter" or "Zurück", so keyboard and screen reader land on the new step. */
function StepHeading({ title, takeFocus }: { title: string; takeFocus: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (takeFocus) ref.current?.focus({ preventScroll: true })
  }, [takeFocus])

  return (
    <h2 ref={ref} tabIndex={-1} className="display text-[1.75rem] outline-none">
      {title}
    </h2>
  )
}

interface ApplicationFormProps {
  job: PublicJob
  onSubmitted: (applicant: { firstName: string; lastName: string }) => void
  /** Prefills every answer except the consent (live demo). */
  sample?: SampleApplicant
  /** "phone": lives inside the phone frame of the live demo and scrolls there. */
  variant?: 'page' | 'phone'
}

export function ApplicationForm({ job, onSubmitted, sample, variant = 'page' }: ApplicationFormProps) {
  const submit = useSubmitApplication()
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const [moved, setMoved] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  // Honeypot: invisible to people, tempting for bots. Never part of the schema.
  const [website, setWebsite] = useState('')
  const scrollArea = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)

  const knownJobGroup = (JOB_GROUPS as readonly string[]).includes(job.job_group)
    ? (job.job_group as JobGroup)
    : undefined

  const [today] = useState(() => new Date())

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    trigger,
    formState: { errors, touchedFields },
  } = useForm<ApplicationFormValues, unknown, ApplicationInput>({
    resolver: zodResolver(applicationSchema),
    // Validate when a field is left, then with every keystroke.
    mode: 'onTouched',
    defaultValues: {
      job_id: job.id,
      first_name: sample?.first_name ?? '',
      last_name: sample?.last_name ?? '',
      phone: sample?.phone ?? '',
      email: sample?.email ?? '',
      // The ad already says which profession it is for: one tap less.
      job_group: sample?.job_group ?? knownJobGroup,
      experience_years: sample?.experience_years ?? 0,
      has_nursing_exam: sample?.has_nursing_exam,
      employment_type: sample?.employment_type,
      has_drivers_license: sample?.has_drivers_license,
      earliest_start: sample ? toIsoDate(addDays(today, sample.startInDays)) : '',
      message: sample?.message ?? '',
    },
  })

  const quickStarts = [
    { label: 'Ab sofort', value: toIsoDate(today) },
    { label: 'In 1 Monat', value: toIsoDate(addDays(today, 30)) },
    { label: 'In 3 Monaten', value: toIsoDate(addDays(today, 90)) },
  ]
  const values = useWatch({ control })
  const messageLength = values.message?.length ?? 0
  const stepHasError = STEPS[step].fields.some((field) => errors[field])
  // Field errors clear themselves while the applicant corrects them; so does this hint.
  const formError = stepHasError ? 'Bitte prüfe die markierten Angaben.' : submitError

  /** True once a text field was left with a value the schema accepts. */
  const isValid = (field: 'first_name' | 'last_name' | 'phone' | 'email') =>
    Boolean(touchedFields[field]) && !errors[field] && Boolean(values[field])

  function goTo(next: number) {
    setDirection(next > step ? 1 : -1)
    setStep(next)
    setMoved(true)
    if (variant === 'phone') {
      scrollArea.current?.scrollTo({ top: 0 })
    } else if (top.current) {
      // On a phone the job header scrolls away to make room for the new step. Beside the
      // job (desktop) the page only moves when the top of the form is out of sight.
      const besideJob = window.matchMedia(SPLIT_QUERY).matches
      if (!besideJob || top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView({ block: 'start' })
    }
  }

  async function goForward() {
    const valid = await trigger(STEPS[step].fields, { shouldFocus: true })
    if (valid) goTo(step + 1)
  }

  const onValid = (data: ApplicationInput) => {
    setSubmitError(null)
    submit.mutate(
      { ...data, website },
      {
        onSuccess: () => onSubmitted({ firstName: data.first_name, lastName: data.last_name }),
        onError: (error) => {
          let serverErrors: FieldErrors<ApplicationFormValues> = {}
          if (error instanceof FunctionCallError && error.body?.fields) {
            // The server validates again. Show its messages next to the fields.
            for (const [field, message] of Object.entries(error.body.fields)) {
              setError(field as FieldName, { type: 'server', message })
              serverErrors = { ...serverErrors, [field]: { type: 'server', message } }
            }
          }
          setSubmitError(informal(error.message))
          if (Object.keys(serverErrors).length > 0) goTo(stepOfFirstError(serverErrors))
        },
      },
    )
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    // Enter in a field of step 1 or 2 means "Weiter", not "send".
    if (step < LAST_STEP) {
      event.preventDefault()
      void goForward()
      return
    }
    void handleSubmit(onValid, (invalid) => goTo(stepOfFirstError(invalid)))(event)
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollArea}
        className={cn(
          'flex-1',
          // Beside the job the buttons follow the last field instead of waiting at the bottom of the window.
          variant === 'page' ? 'lg:flex-none' : 'scrollbar-none min-h-0 overflow-y-auto',
        )}
      >
        <div
          ref={top}
          className={cn(COLUMN, 'scroll-mt-4 pt-5 pb-8', variant === 'page' && `${FORM_COLUMN_SPLIT} lg:pt-12`)}
        >
          <Progress step={step} />

          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <m.div
              key={step}
              custom={direction}
              variants={STEP_MOTION}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
              className="mt-5 space-y-7"
            >
              <StepHeading title={STEPS[step].title} takeFocus={moved} />

              {step === 0 && (
                <>
                  <Controller
                    control={control}
                    name="job_group"
                    render={({ field, fieldState }) => (
                      <ChoiceGroup
                        legend="Deine Berufsgruppe"
                        layout="stack"
                        options={JOB_GROUP_OPTIONS}
                        value={field.value}
                        onChange={field.onChange}
                        inputRef={field.ref}
                        error={fieldState.error?.message && informal(fieldState.error.message)}
                      />
                    )}
                  />

                  <Controller
                    control={control}
                    name="has_nursing_exam"
                    render={({ field, fieldState }) => (
                      <ChoiceGroup
                        legend="Hast du ein Pflegeexamen?"
                        options={YES_NO}
                        value={toYesNo(field.value)}
                        onChange={(value) => field.onChange(value === 'ja')}
                        inputRef={field.ref}
                        error={fieldState.error?.message && informal(fieldState.error.message)}
                      />
                    )}
                  />

                  <Controller
                    control={control}
                    name="experience_years"
                    render={({ field, fieldState }) => (
                      <div>
                        <Label htmlFor="experience_years" className="mb-2.5 block text-base leading-snug">
                          Berufserfahrung in Jahren
                        </Label>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            className="size-14 rounded-xl border-input"
                            aria-label="Ein Jahr weniger"
                            disabled={!Number.isFinite(field.value) || field.value <= 0}
                            onClick={() => field.onChange(Math.max(0, (field.value || 0) - 1))}
                          >
                            <MinusIcon className="size-5" />
                          </Button>
                          <Input
                            id="experience_years"
                            ref={field.ref}
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={60}
                            step={1}
                            className={cn(FIELD_CLASS, 'tabular w-24 px-2 text-center text-xl font-medium md:text-xl')}
                            aria-invalid={fieldState.error ? true : undefined}
                            aria-describedby={fieldState.error ? 'experience_years-error' : undefined}
                            value={Number.isFinite(field.value) ? field.value : ''}
                            onChange={(event) => field.onChange(event.target.valueAsNumber)}
                            onBlur={field.onBlur}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            className="size-14 rounded-xl border-input"
                            aria-label="Ein Jahr mehr"
                            disabled={field.value >= 60}
                            onClick={() => field.onChange(Math.min(60, (field.value || 0) + 1))}
                          >
                            <PlusIcon className="size-5" />
                          </Button>
                        </div>
                        <FieldError id="experience_years-error" message={fieldState.error?.message} />
                      </div>
                    )}
                  />
                </>
              )}

              {step === 1 && (
                <>
                  <Controller
                    control={control}
                    name="employment_type"
                    render={({ field, fieldState }) => (
                      <ChoiceGroup
                        legend="Gewünschte Arbeitszeit"
                        options={EMPLOYMENT_OPTIONS}
                        value={field.value}
                        onChange={field.onChange}
                        inputRef={field.ref}
                        error={fieldState.error?.message && informal(fieldState.error.message)}
                      />
                    )}
                  />

                  <Controller
                    control={control}
                    name="has_drivers_license"
                    render={({ field, fieldState }) => (
                      <ChoiceGroup
                        legend="Hast du einen Führerschein?"
                        options={YES_NO}
                        value={toYesNo(field.value)}
                        onChange={(value) => field.onChange(value === 'ja')}
                        inputRef={field.ref}
                        error={fieldState.error?.message && informal(fieldState.error.message)}
                      />
                    )}
                  />

                  <div>
                    <Label htmlFor="earliest_start" className="mb-2.5 block text-base leading-snug">
                      Frühester Starttermin
                    </Label>
                    <div className="mb-2 grid grid-cols-3 gap-2">
                      {quickStarts.map((quick) => {
                        const active = values.earliest_start === quick.value
                        return (
                          <button
                            key={quick.label}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setValue('earliest_start', quick.value, { shouldValidate: true, shouldDirty: true })
                            }
                            className={cn(
                              'focus-ring min-h-12 cursor-pointer rounded-xl border px-2 text-[0.9375rem] leading-tight transition-colors duration-150',
                              active
                                ? 'border-petrol-700 bg-petrol-50 font-medium text-petrol-900 ring-1 ring-petrol-700'
                                : 'border-input bg-card hover:border-petrol-600',
                            )}
                          >
                            {quick.label}
                          </button>
                        )
                      })}
                    </div>
                    <Input
                      id="earliest_start"
                      type="date"
                      min={toIsoDate(today)}
                      className={cn(FIELD_CLASS, 'w-full')}
                      aria-label="Frühester Starttermin als Datum"
                      aria-invalid={errors.earliest_start ? true : undefined}
                      aria-describedby={errors.earliest_start ? 'earliest_start-error' : undefined}
                      {...register('earliest_start')}
                    />
                    <FieldError id="earliest_start-error" message={errors.earliest_start?.message} />
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <TextField
                      id="first_name"
                      label="Vorname"
                      error={errors.first_name?.message}
                      valid={isValid('first_name')}
                    >
                      <Input
                        id="first_name"
                        autoComplete="given-name"
                        className={FIELD_CLASS}
                        aria-invalid={errors.first_name ? true : undefined}
                        aria-describedby={errors.first_name ? 'first_name-error' : undefined}
                        {...register('first_name')}
                      />
                    </TextField>
                    <TextField
                      id="last_name"
                      label="Nachname"
                      error={errors.last_name?.message}
                      valid={isValid('last_name')}
                    >
                      <Input
                        id="last_name"
                        autoComplete="family-name"
                        className={FIELD_CLASS}
                        aria-invalid={errors.last_name ? true : undefined}
                        aria-describedby={errors.last_name ? 'last_name-error' : undefined}
                        {...register('last_name')}
                      />
                    </TextField>
                  </div>

                  <TextField
                    id="phone"
                    label="Handynummer"
                    error={errors.phone?.message}
                    valid={isValid('phone')}
                    hint="Am besten die Nummer, unter der du per WhatsApp erreichbar bist."
                  >
                    <Input
                      id="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="0171 1234567"
                      className={FIELD_CLASS}
                      aria-invalid={errors.phone ? true : undefined}
                      aria-describedby={errors.phone ? 'phone-error' : 'phone-hint'}
                      {...register('phone')}
                    />
                  </TextField>

                  <TextField id="email" label="E-Mail-Adresse" error={errors.email?.message} valid={isValid('email')}>
                    <Input
                      id="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      className={FIELD_CLASS}
                      aria-invalid={errors.email ? true : undefined}
                      aria-describedby={errors.email ? 'email-error' : undefined}
                      {...register('email')}
                    />
                  </TextField>

                  <div>
                    <Label htmlFor="message" className="mb-2 block text-base leading-snug">
                      Möchtest du uns noch etwas sagen?{' '}
                      <span className="font-normal text-muted-foreground">(freiwillig)</span>
                    </Label>
                    <Textarea
                      id="message"
                      rows={3}
                      maxLength={MESSAGE_MAX_LENGTH}
                      className="rounded-xl px-4 py-3 text-base md:text-base"
                      aria-invalid={errors.message ? true : undefined}
                      aria-describedby={errors.message ? 'message-error' : 'message-hint'}
                      {...register('message')}
                    />
                    <p id="message-hint" className="tabular mt-2 text-sm text-muted-foreground">
                      {messageLength} von {MESSAGE_MAX_LENGTH} Zeichen
                    </p>
                    <FieldError id="message-error" message={errors.message?.message} />
                  </div>

                  {/* Honeypot. Hidden from sight, keyboard and screen readers. */}
                  <div className="absolute -left-[9999px] size-px overflow-hidden" aria-hidden="true">
                    <label htmlFor="website">Website (bitte leer lassen)</label>
                    <input
                      id="website"
                      name="website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={website}
                      onChange={(event) => setWebsite(event.target.value)}
                    />
                  </div>

                  <Controller
                    control={control}
                    name="consent"
                    render={({ field, fieldState }) => (
                      <div>
                        <div
                          className={cn(
                            'flex items-start gap-3 rounded-xl border bg-card p-4',
                            fieldState.error ? 'border-destructive' : 'border-linen-300',
                          )}
                        >
                          <Checkbox
                            id="consent"
                            ref={field.ref}
                            className="mt-0.5 size-6 rounded-md"
                            checked={field.value === true}
                            onCheckedChange={(checked) => field.onChange(checked === true)}
                            aria-invalid={fieldState.error ? true : undefined}
                            aria-describedby={fieldState.error ? 'consent-error' : undefined}
                          />
                          <Label htmlFor="consent" className="block text-[0.9375rem] leading-snug font-normal">
                            Ich bin einverstanden, dass {job.client?.name} meine Angaben verarbeitet, um meine Bewerbung
                            zu prüfen und mich zu kontaktieren. Die Einwilligung kann ich jederzeit widerrufen.{' '}
                            <Link
                              to="/datenschutz"
                              target="_blank"
                              className="focus-ring rounded-sm font-medium text-primary underline underline-offset-4"
                            >
                              Datenschutzhinweise
                            </Link>
                          </Label>
                        </div>
                        <FieldError id="consent-error" message={fieldState.error?.message} />
                      </div>
                    )}
                  />
                </>
              )}
            </m.div>
          </AnimatePresence>

          {formError && (
            <p role="alert" className="mt-6 rounded-xl border border-rust/30 bg-rust-soft p-3.5 font-medium text-rust">
              {formError}
            </p>
          )}
        </div>
      </div>

      <div
        className={cn(
          'border-t border-linen-300 bg-linen pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]',
          // Beside the job the line spans the fields only, not the gap to the petrol half.
          variant === 'page' && 'sticky bottom-0 lg:border-t-0 lg:pt-0 lg:pb-6',
        )}
      >
        {/* The same column as the fields above, padding included: the buttons line up with them. */}
        <div
          className={cn(
            COLUMN,
            'flex gap-2',
            variant === 'page' &&
              `${FORM_COLUMN_SPLIT} lg:relative lg:pt-3 lg:before:absolute lg:before:top-0 lg:before:right-0 lg:before:left-14 lg:before:h-px lg:before:bg-linen-300`,
          )}
        >
          {step > 0 && (
            <Button
              type="button"
              variant="outline"
              size="touch"
              // The phone frame of the live demo is narrower than a real phone: the arrow alone has to do.
              className={cn('border-input px-4', variant === 'phone' && 'w-14 px-0')}
              aria-label={variant === 'phone' ? 'Zurück' : undefined}
              onClick={() => goTo(step - 1)}
              disabled={submit.isPending}
            >
              <ArrowLeftIcon aria-hidden="true" />
              {variant !== 'phone' && 'Zurück'}
            </Button>
          )}
          {/*
            The keys matter: without them React turns the "Weiter" button into the submit button
            in place, and the click that brought the applicant to the last step would also send the form.
          */}
          {step < LAST_STEP ? (
            <Button
              key="next"
              type="button"
              size="touch"
              className="min-w-0 flex-1 shrink"
              onClick={() => void goForward()}
            >
              Weiter
              <ArrowRightIcon aria-hidden="true" />
            </Button>
          ) : (
            <Button
              key="submit"
              type="submit"
              size="touch"
              className="min-w-0 flex-1 shrink px-4"
              disabled={submit.isPending}
            >
              {submit.isPending ? (
                <Loader2Icon className="animate-spin" aria-hidden="true" />
              ) : (
                variant !== 'phone' && <SendIcon aria-hidden="true" />
              )}
              {submit.isPending ? 'Wird gesendet …' : 'Bewerbung absenden'}
            </Button>
          )}
        </div>
      </div>
    </form>
  )
}
