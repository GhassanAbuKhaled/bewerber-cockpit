import { useQueryClient } from '@tanstack/react-query'
import { cn } from 'cn'
import { Building2Icon, InboxIcon, WandSparklesIcon } from 'lucide-react'
import { domMax, LazyMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { JOB_GROUPS, type JobGroup } from '@shared/application-schema.ts'
import { ApplicationDrawer } from '@/components/application-drawer'
import { ApplicationList } from '@/components/application-list'
import { ApplyFlow, type ApplyFlowHandle } from '@/components/apply-flow'
import { Brand } from '@/components/brand'
import { CommandPalette } from '@/components/command-palette'
import { DemoBanner } from '@/components/demo-banner'
import { EmptyState, ErrorNote } from '@/components/empty-state'
import { JourneyRail } from '@/components/journey-rail'
import { KpiRow } from '@/components/kpi-row'
import { PhoneFrame } from '@/components/phone-frame'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Toaster } from '@/components/ui/sonner'
import { fullName, type Submission } from '@/lib/applicant'
import { useAuth } from '@/lib/auth-context'
import { DEMO_LOGINS, LIVE_DEMO_LOGIN, type DemoLogin } from '@/lib/demo-logins'
import { useApplications, useContactsToday, useOwnJobs, useProfile, type Application } from '@/lib/queries'
import { useApplicationsRealtime } from '@/lib/realtime'
import { randomSampleApplicant } from '@/lib/sample-applicants'
import { supabase } from '@/lib/supabase'
import { useMediaQuery } from '@/lib/use-media-query'
import { useArrivalClock } from '@/lib/use-scoring-phase'
import { ListSkeleton } from '@/pages/applications-page'

type Tab = 'bewerbung' | 'cockpit'

/** Without Realtime (or from a second device) a new application still shows up after this long. */
const FALLBACK_REFRESH_MS = 10_000

/**
 * Start page: the applicant's phone on the left, the facility's cockpit on
 * the right. What is sent on the left arrives on the right while you watch.
 *
 * Nothing here is special-cased for the demo: the phone holds the public
 * short application (anonymous, through the Edge Function), the cockpit is the
 * normal one behind a login. The page signs in with the public demo account of
 * one facility, the same one the login page offers.
 */
export function LivePage() {
  const { session, loading } = useAuth()
  const profile = useProfile(session?.user.id)
  const queryClient = useQueryClient()
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  const [signInFailed, setSignInFailed] = useState(false)
  const [tab, setTab] = useState<Tab>('bewerbung')
  const [submission, setSubmission] = useState<Submission | null>(null)
  const flow = useRef<ApplyFlowHandle>(null)
  const tabs = useRef<HTMLDivElement>(null)
  const autoSignIn = useRef(false)

  const signIn = useCallback((login: DemoLogin) => {
    setSignInFailed(false)
    void supabase.auth
      .signInWithPassword({ email: login.email, password: login.password })
      .then(({ error }) => setSignInFailed(Boolean(error)))
  }, [])

  // Nobody logged in: open the cockpit of the demo hospital. An existing login is left alone.
  useEffect(() => {
    if (loading || session || autoSignIn.current) return
    autoSignIn.current = true
    void supabase.auth
      .signInWithPassword({ email: LIVE_DEMO_LOGIN.email, password: LIVE_DEMO_LOGIN.password })
      .then(({ error }) => setSignInFailed(Boolean(error)))
  }, [loading, session])

  const client = profile.data?.role === 'kunde' ? profile.data.client : null
  const isAgency = profile.data?.role === 'agentur'
  const jobs = useOwnJobs(Boolean(client))
  // The first job of the facility: its applications are the ones this cockpit shows.
  const job = jobs.data?.[0]

  function fillSample() {
    if (!job) return
    const group = (JOB_GROUPS as readonly string[]).includes(job.job_group) ? (job.job_group as JobGroup) : undefined
    setTab('bewerbung')
    flow.current?.fillSample(randomSampleApplicant(group))
  }

  function onSubmitted(applicant: { firstName: string; lastName: string }) {
    setSubmission({ ...applicant, at: Date.now() })
    // Same browser: no need to wait for Realtime to learn about our own submit.
    void queryClient.invalidateQueries({ queryKey: ['applications'] })
    // On a phone the cockpit is the other tab: go there once the thank-you has been seen.
    if (!isDesktop) {
      window.setTimeout(() => {
        setTab('cockpit')
        // The tabs stick to the top, so the list with the new applicant is in view.
        requestAnimationFrame(() => tabs.current?.scrollIntoView({ block: 'start' }))
      }, 1800)
    }
  }

  const waiting = loading || (!session && !signInFailed) || (Boolean(session) && profile.isPending)

  const form = job ? (
    <ApplyFlow ref={flow} job={job} variant={isDesktop ? 'phone' : 'page'} embedded onSubmitted={onSubmitted} />
  ) : (
    <FormPlaceholder waiting={waiting || jobs.isPending} hasClient={Boolean(client)} />
  )

  const cockpit = client ? (
    <LiveCockpit clientName={client.name} dense={!isDesktop} />
  ) : (
    <CockpitGate waiting={waiting} failed={signInFailed} isAgency={isAgency} onSignIn={signIn} />
  )

  return (
    <LazyMotion features={domMax} strict>
      <div className="flex min-h-dvh flex-col lg:h-dvh">
        <DemoBanner />

        <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
          <section
            aria-label="Kurzbewerbung am Handy"
            className="on-petrol bg-petrol-900 text-chalk lg:w-[26rem] lg:shrink-0 lg:overflow-y-auto xl:w-[46rem]"
          >
            <div className="flex h-full flex-col px-5 pt-4 pb-6 lg:px-8 lg:pt-5">
              <div className="flex items-center justify-between gap-3">
                <Brand to="/" />
                <Link
                  to="/stellen"
                  className="focus-ring rounded-md px-2 py-1.5 text-sm font-medium text-chalk-muted transition-colors hover:text-chalk"
                >
                  Offene Stellen
                </Link>
              </div>

              <div className="mt-6 flex min-h-0 flex-1 flex-col gap-6 xl:mt-8 xl:flex-row xl:gap-9">
                <div className="xl:min-w-0 xl:flex-1 xl:pt-4">
                  <h1 className="display text-[2rem] sm:text-[2.375rem] xl:text-[2.5rem]">
                    Links bewerben, rechts zusehen.
                  </h1>
                  <p className="mt-3 max-w-md leading-relaxed text-chalk-muted lg:hidden xl:block">
                    Sende die Kurzbewerbung ab. Im Cockpit erscheint sie sofort, und die KI bewertet sie, während du
                    zusiehst.
                  </p>
                  <Button
                    variant="honey"
                    size="lg"
                    className="mt-5 w-full sm:w-auto xl:w-full"
                    onClick={fillSample}
                    disabled={!job}
                  >
                    <WandSparklesIcon className="size-5" aria-hidden="true" />
                    Beispiel-Bewerbung ausfüllen
                  </Button>

                  {client && (
                    <div className="mt-9 hidden border-t border-white/15 pt-6 xl:block">
                      <JourneyRail submission={submission} />
                    </div>
                  )}
                </div>

                {isDesktop && (
                  <div className="flex min-h-0 flex-1 justify-center">
                    <PhoneFrame className="h-[min(43rem,calc(100dvh-17.5rem))] min-h-[26rem] xl:h-[min(43rem,calc(100dvh-9.5rem))]">
                      {form}
                    </PhoneFrame>
                  </div>
                )}
              </div>
            </div>
          </section>

          {isDesktop ? (
            <section aria-label="Cockpit der Einrichtung" className="scrollbar-quiet min-w-0 flex-1 overflow-y-auto">
              <div className="@container px-6 py-6 xl:px-8">{cockpit}</div>
            </section>
          ) : (
            <div ref={tabs} className="flex flex-1 flex-col">
              <div
                role="tablist"
                aria-label="Ansicht"
                className="sticky top-0 z-30 grid grid-cols-2 gap-1 border-b border-linen-300 bg-linen p-1.5"
              >
                {(['bewerbung', 'cockpit'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    id={`tab-${value}`}
                    aria-selected={tab === value}
                    aria-controls={`panel-${value}`}
                    onClick={() => setTab(value)}
                    className={cn(
                      'focus-ring h-11 cursor-pointer rounded-lg text-[0.9375rem] font-medium transition-colors duration-150',
                      tab === value ? 'bg-petrol-700 text-white' : 'text-muted-foreground hover:bg-linen-200',
                    )}
                  >
                    {value === 'bewerbung' ? 'Bewerbung' : 'Cockpit'}
                  </button>
                ))}
              </div>

              {tab === 'bewerbung' ? (
                <div
                  role="tabpanel"
                  id="panel-bewerbung"
                  aria-labelledby="tab-bewerbung"
                  className="flex flex-1 flex-col"
                >
                  {form}
                </div>
              ) : (
                <div role="tabpanel" id="panel-cockpit" aria-labelledby="tab-cockpit" className="@container px-4 py-5">
                  {cockpit}
                </div>
              )}
            </div>
          )}
        </div>
        <Toaster position="top-center" />
      </div>
    </LazyMotion>
  )
}

function FormPlaceholder({ waiting, hasClient }: { waiting: boolean; hasClient: boolean }) {
  if (waiting) {
    return (
      <div className="flex-1 space-y-4 p-5" aria-busy="true" aria-label="Kurzbewerbung wird geladen">
        <Skeleton className="h-7 w-4/5" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="mt-6 h-2 w-full" />
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
      </div>
    )
  }
  return (
    <p className="flex flex-1 items-center justify-center p-8 text-center text-muted-foreground">
      {hasClient
        ? 'Für diese Einrichtung ist gerade keine Stelle ausgeschrieben.'
        : 'Die Kurzbewerbung erscheint, sobald das Cockpit einer Einrichtung geöffnet ist.'}
    </p>
  )
}

/** What the right side shows while there is no facility's cockpit to show. */
function CockpitGate({
  waiting,
  failed,
  isAgency,
  onSignIn,
}: {
  waiting: boolean
  failed: boolean
  isAgency: boolean
  onSignIn: (login: DemoLogin) => void
}) {
  const facilities = DEMO_LOGINS.filter((login) => login.key !== 'agentur')

  if (waiting) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Cockpit wird geöffnet">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <ListSkeleton rows={6} />
      </div>
    )
  }

  if (failed) {
    return (
      <ErrorNote
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => onSignIn(LIVE_DEMO_LOGIN)}>
              Erneut versuchen
            </Button>
            <Button asChild variant="ghost">
              <Link to="/">Zur Anmeldung</Link>
            </Button>
          </div>
        }
      >
        Das Demo-Cockpit konnte nicht geöffnet werden. Vermutlich ist der Server gerade nicht erreichbar.
      </ErrorNote>
    )
  }

  return (
    <div className="rounded-2xl border border-linen-300 bg-card">
      <EmptyState
        icon={Building2Icon}
        title={isAgency ? 'Die Agentur sieht keine Bewerbungen' : 'Dieser Zugang gehört zu keiner Einrichtung'}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            {facilities.map((login) => (
              <Button key={login.key} variant="outline" onClick={() => onSignIn(login)}>
                Als {login.label} ansehen
              </Button>
            ))}
          </div>
        }
      >
        Bewerbungen sieht nur die Einrichtung, bei der sich jemand beworben hat. Für die Live-Demo braucht es das
        Cockpit einer Einrichtung.
      </EmptyState>
    </div>
  )
}

function LiveCockpit({ clientName, dense }: { clientName: string; dense: boolean }) {
  const queryClient = useQueryClient()
  const applications = useApplications()
  const contactsToday = useContactsToday(true)
  const connected = useApplicationsRealtime(true)
  const [openId, setOpenId] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')

  useArrivalClock(
    applications.data,
    useCallback((application: Application) => {
      setAnnouncement(`Neue Bewerbung von ${fullName(application)} eingegangen.`)
    }, []),
  )

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void queryClient.invalidateQueries({ queryKey: ['applications'] })
    }, FALLBACK_REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [queryClient])

  const all = applications.data ?? []

  return (
    <div className={dense ? 'space-y-4' : 'space-y-6'}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 className={cn('display', dense ? 'text-2xl' : 'text-[1.875rem]')}>{clientName}</h2>
          <p className="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground">
            <span
              aria-hidden="true"
              className={cn('size-2 rounded-full', connected ? 'animate-pulse-dot bg-moss text-moss' : 'bg-petrol-300')}
            />
            {dense
              ? connected
                ? 'Live verbunden'
                : 'Cockpit der Personalabteilung'
              : connected
                ? 'Live verbunden. So sieht die Personalabteilung ihre Bewerbungen.'
                : 'So sieht die Personalabteilung ihre Bewerbungen.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <CommandPalette tone="light" />
          <Button asChild variant="outline">
            <Link to="/dashboard">Cockpit öffnen</Link>
          </Button>
        </div>
      </div>

      <KpiRow applications={applications.data} contactsToday={contactsToday.data} />

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {applications.isPending && <ListSkeleton rows={6} />}

      {applications.isError && (
        <ErrorNote
          action={
            <Button variant="outline" onClick={() => applications.refetch()}>
              Erneut versuchen
            </Button>
          }
        >
          Die Bewerbungen konnten nicht geladen werden.
        </ErrorNote>
      )}

      {applications.data && all.length === 0 && (
        <div className="rounded-2xl border border-linen-300 bg-card">
          <EmptyState icon={InboxIcon} title="Noch keine Bewerbungen">
            Sende im Handy eine Kurzbewerbung ab. Sie erscheint hier, sobald sie gespeichert ist.
          </EmptyState>
        </div>
      )}

      {all.length > 0 && <ApplicationList applications={all} onOpen={(application) => setOpenId(application.id)} />}

      <ApplicationDrawer
        applicationId={openId}
        preview={openId ? all.find((application) => application.id === openId) : undefined}
        onClose={() => setOpenId(null)}
      />
    </div>
  )
}
