import { zodResolver } from '@hookform/resolvers/zod'
import { CircleCheckIcon, Loader2Icon, MinusIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useParams } from 'react-router'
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
import { ChoiceGroup } from '@/components/choice-group'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { addDays, toIsoDate } from '@/lib/format'
import { FunctionCallError, usePublicJob, useSubmitApplication, type PublicJob } from '@/lib/queries'

const YES_NO = [
  { value: 'ja', label: 'Ja' },
  { value: 'nein', label: 'Nein' },
] as const

const JOB_GROUP_OPTIONS = JOB_GROUPS.map((value) => ({ value, label: JOB_GROUP_LABELS[value] }))
const EMPLOYMENT_OPTIONS = EMPLOYMENT_TYPES.map((value) => ({
  value,
  label: EMPLOYMENT_TYPE_LABELS[value],
}))

const INPUT_CLASS = 'h-12 text-base md:text-base'

function toYesNo(value: boolean | undefined) {
  return value === undefined ? undefined : value ? 'ja' : 'nein'
}

export function ApplyPage() {
  const { jobId } = useParams()
  const job = usePublicJob(jobId)
  const [submittedName, setSubmittedName] = useState<string | null>(null)

  if (job.isPending) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Stelle wird geladen">
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (job.isError || !job.data) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl leading-tight font-bold tracking-tight">Diese Stelle ist nicht mehr verfügbar</h1>
        <p className="text-muted-foreground">
          Vielleicht wurde sie bereits besetzt. Schauen Sie sich die anderen offenen Stellen an.
        </p>
        <Button asChild className="h-12 px-5 text-base">
          <Link to="/">Offene Stellen ansehen</Link>
        </Button>
      </div>
    )
  }

  if (submittedName !== null) {
    return <SuccessMessage firstName={submittedName} job={job.data} />
  }

  return <ApplicationForm job={job.data} onSubmitted={setSubmittedName} />
}

function SuccessMessage({ firstName, job }: { firstName: string; job: PublicJob }) {
  return (
    <div className="space-y-5" role="status">
      <CircleCheckIcon className="size-12 text-pen-green" aria-hidden="true" />
      <h1 className="text-3xl leading-tight font-bold tracking-tight text-balance">
        Vielen Dank, {firstName}. Ihre Bewerbung ist angekommen.
      </h1>
      <p className="max-w-prose text-lg">
        {job.client?.name} hat Ihre Angaben für die Stelle „{job.title}“ erhalten und meldet sich per
        WhatsApp oder Telefon bei Ihnen.
      </p>
      <Button asChild variant="outline" className="h-12 px-5 text-base">
        <Link to="/">Weitere Stellen ansehen</Link>
      </Button>
    </div>
  )
}

function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (!message) return null
  return (
    <p id={id} className="mt-1.5 text-sm text-destructive">
      {message}
    </p>
  )
}

function ApplicationForm({ job, onSubmitted }: { job: PublicJob; onSubmitted: (firstName: string) => void }) {
  const submit = useSubmitApplication()
  const [submitError, setSubmitError] = useState<string | null>(null)
  // Honeypot: invisible to people, tempting for bots. Never part of the schema.
  const [website, setWebsite] = useState('')

  const knownJobGroup = (JOB_GROUPS as readonly string[]).includes(job.job_group)
    ? (job.job_group as JobGroup)
    : undefined

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<ApplicationFormValues, unknown, ApplicationInput>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      job_id: job.id,
      first_name: '',
      last_name: '',
      phone: '',
      email: '',
      // The ad already says which profession it is for: one tap less.
      job_group: knownJobGroup,
      experience_years: 0,
      earliest_start: '',
      message: '',
    },
  })

  const today = new Date()
  const quickStarts = [
    { label: 'Ab sofort', value: toIsoDate(today) },
    { label: 'In 1 Monat', value: toIsoDate(addDays(today, 30)) },
    { label: 'In 3 Monaten', value: toIsoDate(addDays(today, 90)) },
  ]
  const earliestStart = useWatch({ control, name: 'earliest_start' })
  const messageLength = useWatch({ control, name: 'message' })?.length ?? 0
  // Field errors clear themselves while the applicant corrects them; so does this hint.
  const formError = Object.keys(errors).length > 0 ? 'Bitte prüfen Sie die markierten Angaben.' : submitError

  const onValid = (data: ApplicationInput) => {
    setSubmitError(null)
    submit.mutate(
      { ...data, website },
      {
        onSuccess: () => {
          window.scrollTo(0, 0)
          onSubmitted(data.first_name)
        },
        onError: (error) => {
          if (error instanceof FunctionCallError && error.body?.fields) {
            // The server validates again. Show its messages next to the fields.
            for (const [field, message] of Object.entries(error.body.fields)) {
              setError(field as keyof ApplicationFormValues, { type: 'server', message })
            }
          }
          setSubmitError(error.message)
        },
      },
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl leading-tight font-bold tracking-tight text-balance">{job.title}</h1>
        <p className="text-lg text-muted-foreground">
          {job.client?.name}, {job.city}
        </p>
        <p className="max-w-prose">{job.description}</p>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit(onValid)}
        className="space-y-6 rounded-lg border bg-card p-4 sm:p-6"
      >
        <div>
          <h2 className="text-xl font-bold">Kurzbewerbung</h2>
          <p className="text-muted-foreground">Dauert etwa eine Minute. Ein Lebenslauf ist nicht nötig.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="first_name" className="mb-2 text-base">
              Vorname
            </Label>
            <Input
              id="first_name"
              autoComplete="given-name"
              className={INPUT_CLASS}
              aria-invalid={errors.first_name ? true : undefined}
              aria-describedby={errors.first_name ? 'first_name-error' : undefined}
              {...register('first_name')}
            />
            <FieldError id="first_name-error" message={errors.first_name?.message} />
          </div>
          <div>
            <Label htmlFor="last_name" className="mb-2 text-base">
              Nachname
            </Label>
            <Input
              id="last_name"
              autoComplete="family-name"
              className={INPUT_CLASS}
              aria-invalid={errors.last_name ? true : undefined}
              aria-describedby={errors.last_name ? 'last_name-error' : undefined}
              {...register('last_name')}
            />
            <FieldError id="last_name-error" message={errors.last_name?.message} />
          </div>
        </div>

        <div>
          <Label htmlFor="phone" className="mb-2 text-base">
            Telefonnummer
          </Label>
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0171 1234567"
            className={INPUT_CLASS}
            aria-invalid={errors.phone ? true : undefined}
            aria-describedby={errors.phone ? 'phone-error' : 'phone-hint'}
            {...register('phone')}
          />
          {!errors.phone && (
            <p id="phone-hint" className="mt-1.5 text-sm text-muted-foreground">
              Am besten Ihre Mobilnummer, unter der Sie per WhatsApp erreichbar sind.
            </p>
          )}
          <FieldError id="phone-error" message={errors.phone?.message} />
        </div>

        <div>
          <Label htmlFor="email" className="mb-2 text-base">
            E-Mail-Adresse
          </Label>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            className={INPUT_CLASS}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? 'email-error' : undefined}
            {...register('email')}
          />
          <FieldError id="email-error" message={errors.email?.message} />
        </div>

        <Controller
          control={control}
          name="job_group"
          render={({ field, fieldState }) => (
            <ChoiceGroup
              legend="Ihre Berufsgruppe"
              layout="stack"
              options={JOB_GROUP_OPTIONS}
              value={field.value}
              onChange={field.onChange}
              error={fieldState.error?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="experience_years"
          render={({ field, fieldState }) => (
            <div>
              <Label htmlFor="experience_years" className="mb-2 text-base">
                Berufserfahrung in Jahren
              </Label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="size-12 border-input"
                  aria-label="Ein Jahr weniger"
                  disabled={!Number.isFinite(field.value) || field.value <= 0}
                  onClick={() => field.onChange(Math.max(0, (field.value || 0) - 1))}
                >
                  <MinusIcon />
                </Button>
                <Input
                  id="experience_years"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={60}
                  step={1}
                  className={`${INPUT_CLASS} tabular w-20 text-center`}
                  aria-invalid={fieldState.error ? true : undefined}
                  aria-describedby={fieldState.error ? 'experience_years-error' : undefined}
                  value={Number.isFinite(field.value) ? field.value : ''}
                  onChange={(event) => field.onChange(event.target.valueAsNumber)}
                  onBlur={field.onBlur}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="size-12 border-input"
                  aria-label="Ein Jahr mehr"
                  disabled={field.value >= 60}
                  onClick={() => field.onChange(Math.min(60, (field.value || 0) + 1))}
                >
                  <PlusIcon />
                </Button>
              </div>
              <FieldError id="experience_years-error" message={fieldState.error?.message} />
            </div>
          )}
        />

        <Controller
          control={control}
          name="has_nursing_exam"
          render={({ field, fieldState }) => (
            <ChoiceGroup
              legend="Haben Sie ein Pflegeexamen?"
              options={YES_NO}
              value={toYesNo(field.value)}
              onChange={(value) => field.onChange(value === 'ja')}
              error={fieldState.error?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="employment_type"
          render={({ field, fieldState }) => (
            <ChoiceGroup
              legend="Gewünschte Arbeitszeit"
              options={EMPLOYMENT_OPTIONS}
              value={field.value}
              onChange={field.onChange}
              error={fieldState.error?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="has_drivers_license"
          render={({ field, fieldState }) => (
            <ChoiceGroup
              legend="Haben Sie einen Führerschein?"
              options={YES_NO}
              value={toYesNo(field.value)}
              onChange={(value) => field.onChange(value === 'ja')}
              error={fieldState.error?.message}
            />
          )}
        />

        <div>
          <Label htmlFor="earliest_start" className="mb-2 text-base">
            Frühester Starttermin
          </Label>
          <div className="mb-2 flex flex-wrap gap-2">
            {quickStarts.map((quick) => (
              <Button
                key={quick.label}
                type="button"
                variant={earliestStart === quick.value ? 'secondary' : 'outline'}
                className="h-10 border-input px-3 text-base"
                aria-pressed={earliestStart === quick.value}
                onClick={() => setValue('earliest_start', quick.value, { shouldValidate: true, shouldDirty: true })}
              >
                {quick.label}
              </Button>
            ))}
          </div>
          <Input
            id="earliest_start"
            type="date"
            min={toIsoDate(today)}
            className={`${INPUT_CLASS} w-full sm:w-56`}
            aria-invalid={errors.earliest_start ? true : undefined}
            aria-describedby={errors.earliest_start ? 'earliest_start-error' : undefined}
            {...register('earliest_start')}
          />
          <FieldError id="earliest_start-error" message={errors.earliest_start?.message} />
        </div>

        <div>
          <Label htmlFor="message" className="mb-2 text-base">
            Möchten Sie uns noch etwas mitteilen? <span className="font-normal text-muted-foreground">(freiwillig)</span>
          </Label>
          <Textarea
            id="message"
            rows={3}
            maxLength={MESSAGE_MAX_LENGTH}
            className="text-base md:text-base"
            aria-invalid={errors.message ? true : undefined}
            aria-describedby={errors.message ? 'message-error' : 'message-hint'}
            {...register('message')}
          />
          <p id="message-hint" className="tabular mt-1.5 text-sm text-muted-foreground">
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
              <div className="flex items-start gap-3">
                <Checkbox
                  id="consent"
                  className="mt-0.5 size-6 border-input"
                  checked={field.value === true}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                  aria-invalid={fieldState.error ? true : undefined}
                  aria-describedby={fieldState.error ? 'consent-error' : undefined}
                />
                <Label htmlFor="consent" className="block text-base leading-snug font-normal">
                  Ich bin einverstanden, dass {job.client?.name} meine Angaben verarbeitet, um meine
                  Bewerbung zu prüfen und mich zu kontaktieren. Die Einwilligung kann ich jederzeit
                  widerrufen.{' '}
                  <Link
                    to="/datenschutz"
                    target="_blank"
                    className="font-medium text-primary underline underline-offset-4"
                  >
                    Datenschutzhinweise
                  </Link>
                </Label>
              </div>
              <FieldError id="consent-error" message={fieldState.error?.message} />
            </div>
          )}
        />

        {formError && (
          <p role="alert" className="rounded-lg border border-destructive/40 bg-pen-red-soft p-3 font-medium text-pen-red">
            {formError}
          </p>
        )}

        <Button type="submit" className="h-12 w-full text-base" disabled={submit.isPending}>
          {submit.isPending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
          {submit.isPending ? 'Bewerbung wird gesendet' : 'Bewerbung absenden'}
        </Button>
      </form>
    </div>
  )
}
