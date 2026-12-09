/**
 * The run strip while the workflow "Kundendaten auslesen" works: its steps in a row, named after the
 * nodes in n8n, and a clock in tenths of a second. It stands beside the button, so it stays in view.
 *
 * The page gets no progress from n8n, only the one answer at the end. So the steps follow the clock:
 * the first two take milliseconds and are ticked off at once; the AI step then stays running until the
 * answer is there, and the checks after it are never ticked off before that. Only the clock is measured.
 */
import { cn } from 'cn'
import { CheckIcon, ChevronRightIcon, Loader2Icon } from 'lucide-react'
import { useEffect, useState } from 'react'

const STEPS = [
  { short: 'Webhook', node: 'Webhook: Fragebogen und Transkript', doneAt: 0.3 },
  { short: 'Prompt', node: 'Prompt bauen', doneAt: 0.6 },
  { short: 'KI liest', node: 'KI: Kundendaten auslesen', doneAt: null },
  { short: 'Schema', node: 'KI-Antwort prüfen', doneAt: null },
  { short: 'Zitate', node: 'Zitate und Widersprüche prüfen', doneAt: null },
] as const

/** Seconds since the strip appeared, in tenths. */
function useClock(): number {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const started = performance.now()
    const timer = window.setInterval(() => setSeconds((performance.now() - started) / 1000), 100)
    return () => window.clearInterval(timer)
  }, [])
  return seconds
}

export function RunLog() {
  const seconds = useClock()
  const running = STEPS.findIndex((step) => step.doneAt === null || seconds < step.doneAt)
  // How far the run is, against its usual 10 to 15 seconds. It slows down and never reaches the end.
  const share = 1 - Math.exp(-seconds / 7)

  return (
    <div className="on-petrol relative flex h-11 min-w-0 animate-in items-center gap-3 overflow-hidden rounded-lg bg-petrol-950 pr-3.5 pl-3 font-mono text-[0.8125rem] text-chalk duration-200 fade-in-0 slide-in-from-left-1">
      {/* Read once per step, not with every tick of the clock. */}
      <p role="status" className="sr-only">
        {STEPS[running].node} …
      </p>

      <ol className="flex min-w-0 items-center gap-1.5" aria-hidden="true">
        {STEPS.map((step, index) => {
          const state = index < running ? 'done' : index === running ? 'running' : 'waiting'
          return (
            <li key={step.short} title={step.node} className="flex shrink-0 items-center gap-1.5">
              {index > 0 && <ChevronRightIcon className="mr-0.5 size-3 text-chalk-muted/40" />}
              {state === 'done' && <CheckIcon className="size-3.5 text-moss-soft" strokeWidth={3} />}
              {state === 'running' && (
                <Loader2Icon className="size-3.5 animate-spin text-honey motion-reduce:animate-none" />
              )}
              {state === 'waiting' && <span className="mx-1 size-1 rounded-full bg-chalk-muted/40" />}
              <span
                className={cn(
                  state === 'done' && 'hidden text-chalk-muted sm:inline',
                  state === 'running' && 'text-chalk',
                  state === 'waiting' && 'hidden text-chalk-muted/50 sm:inline',
                )}
              >
                {step.short}
              </span>
            </li>
          )
        })}
      </ol>

      <span className="tabular ml-auto w-[6.5ch] shrink-0 text-right text-chalk" aria-hidden="true">
        {seconds.toFixed(1).replace('.', ',')} s
      </span>

      <span className="absolute inset-x-0 bottom-0 h-0.5 bg-white/10" aria-hidden="true">
        <span
          className="block h-full origin-left bg-honey transition-transform duration-100 ease-linear"
          style={{ transform: `scaleX(${share})` }}
        />
      </span>
    </div>
  )
}
