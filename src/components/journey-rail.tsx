import { cn } from 'cn'
import { CheckIcon } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { findSubmitted, type Submission } from '@/lib/applicant'
import { useApplications, type Application } from '@/lib/queries'
import { useScoringPhase } from '@/lib/use-scoring-phase'

type StationState = 'idle' | 'active' | 'done' | 'calm' | 'failed'

function Station({ state, last, children }: { state: StationState; last?: boolean; children: React.ReactNode }) {
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      {!last && (
        <span
          aria-hidden="true"
          className={cn(
            'absolute top-6 bottom-0 left-[0.6875rem] w-px -translate-x-1/2 transition-colors duration-300',
            state === 'done' ? 'bg-honey' : 'bg-white/20',
          )}
        />
      )}
      <span
        aria-hidden="true"
        className={cn(
          'relative mt-px flex size-[1.375rem] shrink-0 items-center justify-center rounded-full border transition-colors duration-300',
          state === 'done' && 'border-honey bg-honey text-petrol-950',
          state === 'active' && 'border-honey/40',
          state === 'calm' && 'border-honey',
          state === 'failed' && 'border-chalk-muted',
          state === 'idle' && 'border-white/30',
        )}
      >
        {state === 'done' && <CheckIcon className="size-3.5" strokeWidth={3} />}
        {state === 'active' && (
          <span className="absolute -inset-px animate-sweep rounded-full border-2 border-transparent border-t-honey" />
        )}
        {state === 'calm' && <span className="size-1.5 rounded-full bg-honey" />}
      </span>
      <span
        className={cn('min-w-0 text-[0.9375rem] leading-snug', state === 'idle' ? 'text-chalk-muted' : 'text-chalk')}
      >
        <AnimatePresence mode="wait" initial={false}>
          <m.span
            key={`${state}-${String(children)}`}
            className="block"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            {children}
          </m.span>
        </AnimatePresence>
      </span>
    </li>
  )
}

function ScoringStation({ application }: { application: Application }) {
  const phase = useScoringPhase(application)

  if (application.scoring_status === 'done') {
    return (
      <Station state="done" last>
        Von der KI bewertet: Score {application.score}
      </Station>
    )
  }
  if (application.scoring_status === 'failed') {
    return (
      <Station state="failed" last>
        Bewertung fehlgeschlagen
      </Station>
    )
  }
  return phase === 'scoring' ? (
    <Station state="active" last>
      KI bewertet …
    </Station>
  ) : (
    <Station state="calm" last>
      Bewertung ausstehend, die Bewerbung ist gespeichert
    </Station>
  )
}

/**
 * The way of the application that was just sent from the phone, station by
 * station and live: sent, arrived in the cockpit, scored by the AI.
 */
export function JourneyRail({ submission, className }: { submission: Submission | null; className?: string }) {
  const applications = useApplications()
  const arrived = findSubmitted(applications.data, submission)

  return (
    <ol aria-label="Weg der Bewerbung" aria-live="polite" className={className}>
      <Station state={submission ? 'done' : 'idle'}>Im Handy abgesendet</Station>
      <Station state={arrived ? 'done' : submission ? 'active' : 'idle'}>Im Cockpit angekommen</Station>
      {arrived ? (
        <ScoringStation application={arrived} />
      ) : (
        <Station state="idle" last>
          Von der KI bewertet
        </Station>
      )}
    </ol>
  )
}
