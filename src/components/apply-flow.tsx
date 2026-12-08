import { cn } from 'cn'
import { CheckIcon } from 'lucide-react'
import { domAnimation, LazyMotion, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { Link } from 'react-router'
import { ApplicationForm } from '@/components/application-form'
import { ApplySplit, COLUMN, FORM_COLUMN_SPLIT } from '@/components/apply-layout'
import { JobHeader } from '@/components/job-header'
import { Button } from '@/components/ui/button'
import type { PublicJob } from '@/lib/queries'
import type { SampleApplicant } from '@/lib/sample-applicants'

export interface ApplyFlowHandle {
  /** Starts a fresh form with every answer of the sample filled in (not the consent). */
  fillSample: (sample: SampleApplicant) => void
}

interface ApplyFlowProps {
  job: PublicJob
  /** "phone": inside the phone frame of the live demo. */
  variant?: 'page' | 'phone'
  /** The page around it already has its own headline and intro (the live demo). */
  embedded?: boolean
  onSubmitted?: (applicant: { firstName: string; lastName: string }) => void
  ref?: Ref<ApplyFlowHandle>
}

type FlowState =
  | { view: 'form'; run: number; sample?: SampleApplicant }
  | { view: 'done'; run: number; firstName: string }

/** The short application of one job: header, three steps, thank-you screen. */
export function ApplyFlow({ job, variant = 'page', embedded = false, onSubmitted, ref }: ApplyFlowProps) {
  const [state, setState] = useState<FlowState>({ view: 'form', run: 0 })

  useImperativeHandle(
    ref,
    () => ({
      fillSample: (sample) => setState((current) => ({ view: 'form', run: current.run + 1, sample })),
    }),
    [],
  )

  const content = (
    <>
      <JobHeader job={job} variant={variant} embedded={embedded} compact={embedded || state.view === 'done'} />

      {state.view === 'form' ? (
        <ApplicationForm
          key={state.run}
          job={job}
          sample={state.sample}
          variant={variant}
          onSubmitted={(applicant) => {
            if (variant === 'page') window.scrollTo(0, 0)
            setState((current) => ({ view: 'done', run: current.run, firstName: applicant.firstName }))
            onSubmitted?.(applicant)
          }}
        />
      ) : (
        <ApplySuccess
          firstName={state.firstName}
          job={job}
          variant={variant}
          onAgain={() => setState((current) => ({ view: 'form', run: current.run + 1 }))}
        />
      )}
    </>
  )

  return (
    // The animation engine travels with the form, so the page around it paints without waiting for it.
    <LazyMotion features={domAnimation} strict>
      {variant === 'page' ? (
        <ApplySplit>{content}</ApplySplit>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">{content}</div>
      )}
    </LazyMotion>
  )
}

const SPARKS = [
  { angle: -90, color: 'var(--honey)' },
  { angle: -38, color: 'var(--moss)' },
  { angle: 14, color: 'var(--petrol-300)' },
  { angle: 66, color: 'var(--honey)' },
  { angle: 118, color: 'var(--moss)' },
  { angle: 170, color: 'var(--petrol-300)' },
  { angle: 222, color: 'var(--honey)' },
]

/** A ring that closes and a check that draws itself. A few sparks leave once; nothing loops. */
function Celebration() {
  const reduceMotion = useReducedMotion()
  const ease = [0.22, 1, 0.36, 1] as const

  return (
    <div className="relative size-24" aria-hidden="true">
      {!reduceMotion &&
        SPARKS.map((spark, index) => {
          const radians = (spark.angle * Math.PI) / 180
          return (
            <m.span
              key={spark.angle}
              className="absolute top-1/2 left-1/2 -mt-1 -ml-1 size-2 rounded-full"
              style={{ backgroundColor: spark.color }}
              initial={{ x: Math.cos(radians) * 30, y: Math.sin(radians) * 30, opacity: 0, scale: 0.4 }}
              animate={{ x: Math.cos(radians) * 62, y: Math.sin(radians) * 62, opacity: [0, 1, 0], scale: 1 }}
              transition={{ duration: 0.9, delay: 0.45 + index * 0.03, ease }}
            />
          )
        })}
      <svg viewBox="0 0 96 96" className="size-full">
        <circle cx="48" cy="48" r="42" fill="var(--moss-soft)" />
        <m.circle
          cx="48"
          cy="48"
          r="42"
          fill="none"
          stroke="var(--moss)"
          strokeWidth="5"
          strokeLinecap="round"
          transform="rotate(-90 48 48)"
          initial={reduceMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.6, ease }}
        />
        <m.path
          d="M31 49.5 43 61l23-25"
          fill="none"
          stroke="var(--moss)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reduceMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.3, delay: 0.45, ease }}
        />
      </svg>
    </div>
  )
}

function ApplySuccess({
  firstName,
  job,
  variant,
  onAgain,
}: {
  firstName: string
  job: PublicJob
  variant: 'page' | 'phone'
  onAgain: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])

  const steps = [
    { text: 'Deine Bewerbung ist angekommen', done: true },
    { text: `${job.client?.name ?? 'Die Einrichtung'} sieht sich deine Angaben an`, done: false },
    { text: 'Du bekommst eine Nachricht per WhatsApp oder einen Anruf', done: false },
  ]

  return (
    <div className={cn('flex-1', variant === 'phone' && 'scrollbar-none min-h-0 overflow-y-auto')}>
      <div className={cn(COLUMN, 'pt-8 pb-10', variant === 'page' && `${FORM_COLUMN_SPLIT} lg:pt-12`)} role="status">
        <Celebration />
        <h2 ref={heading} tabIndex={-1} className="display mt-6 text-[2rem] outline-none">
          Danke, {firstName}!
        </h2>
        <p className="mt-2 text-xl leading-snug font-medium text-petrol-800">Wir melden uns schnell bei dir.</p>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          {job.client?.name} hat deine Angaben für die Stelle „{job.title}“ erhalten.
        </p>

        <ol className="mt-7 space-y-0">
          {steps.map((step, index) => (
            <li key={step.text} className="relative flex gap-3.5 pb-5 last:pb-0">
              {index < steps.length - 1 && (
                <span className="absolute top-7 bottom-0 left-[0.8125rem] w-px bg-linen-300" aria-hidden="true" />
              )}
              <span
                className={cn(
                  'tabular flex size-[1.6875rem] shrink-0 items-center justify-center rounded-full text-sm font-medium',
                  step.done ? 'bg-moss text-white' : 'border border-input bg-card text-muted-foreground',
                )}
              >
                {step.done ? <CheckIcon className="size-4" strokeWidth={3} aria-label="Erledigt:" /> : index + 1}
              </span>
              <span className={cn('pt-0.5 leading-snug', step.done ? 'font-medium' : 'text-muted-foreground')}>
                {step.text}
              </span>
            </li>
          ))}
        </ol>

        <div className="mt-8">
          {variant === 'phone' ? (
            <Button variant="outline" size="lg" className="w-full border-input" onClick={onAgain}>
              Noch eine Bewerbung senden
            </Button>
          ) : (
            <Button asChild variant="outline" size="touch" className="w-full border-input">
              <Link to="/stellen">Weitere Stellen ansehen</Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
