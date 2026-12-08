import { cn } from 'cn'
import { BriefcaseMedicalIcon } from 'lucide-react'
import { startTransition, useEffect, useRef, useState, type RefObject } from 'react'
import { Link, useNavigationType, useParams } from 'react-router'
import { ApplySplit, COLUMN, FORM_COLUMN_SPLIT, JOB_COLUMN_SPLIT } from '@/components/apply-layout'
import { EmptyState, ErrorNote } from '@/components/empty-state'
import { JobHeader } from '@/components/job-header'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { loadApplyFlow, loadedApplyFlow } from '@/lib/load-apply-flow'
import { usePublicJob } from '@/lib/queries'

// As tall as the screen below banner and header, in every state: the footer stays
// under the fold and nothing on screen moves when the job and then the form arrive.
const SHELL = 'flex min-h-[calc(100dvh-5.25rem)] flex-1 flex-col'

/**
 * True once the browser reports that the job (inside `area`) is on screen.
 * Only then does a freshly opened page ask for the form's code: on a slow phone that
 * code would otherwise be downloaded and unpacked while the job waits to be painted.
 */
function useJobPainted(area: RefObject<HTMLElement | null>, waiting: boolean): boolean {
  const [painted, setPainted] = useState(false)

  useEffect(() => {
    if (!waiting) return
    const done = () => setPainted(true)
    // Browsers that do not report paints (or stopped after a tap) are not kept waiting.
    const timer = window.setTimeout(done, 250)

    let observer: PerformanceObserver | undefined
    if (PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint')) {
      observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const element = (entry as LargestContentfulPaint).element
          if (element && area.current?.contains(element)) done()
        }
      })
      observer.observe({ type: 'largest-contentful-paint', buffered: true })
    }

    return () => {
      window.clearTimeout(timer)
      observer?.disconnect()
    }
  }, [area, waiting])

  return painted
}

function FormSkeleton() {
  return (
    <div className={cn(COLUMN, FORM_COLUMN_SPLIT, 'space-y-4 pt-6 lg:pt-12')}>
      <Skeleton className="h-2 w-full" />
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </div>
  )
}

export function ApplyPage() {
  const { jobId } = useParams()
  const job = usePublicJob(jobId)
  const jobArea = useRef<HTMLDivElement>(null)

  // The form is its own chunk. Coming from the job list it is usually here already.
  const [flow, setFlow] = useState(loadedApplyFlow)
  const [flowFailed, setFlowFailed] = useState(false)
  // Only a page opened from outside (an ad, a message) is staged: job first, then the form's code.
  // After a tap inside the app that code is fetched at once, together with the job.
  const cameFromInside = useNavigationType() === 'PUSH'
  const [staged] = useState(() => !cameFromInside && !loadedApplyFlow())
  const jobPainted = useJobPainted(jobArea, staged && Boolean(job.data))
  const fetchFlow = !flow && !flowFailed && (!staged || jobPainted)

  useEffect(() => {
    if (!fetchFlow) return
    let stale = false
    loadApplyFlow().then(
      (module) => {
        // As a transition: the form is rendered in small slices, so a tap is never kept waiting.
        if (!stale) startTransition(() => setFlow(module))
      },
      () => {
        if (!stale) setFlowFailed(true)
      },
    )
    return () => {
      stale = true
    }
  }, [fetchFlow])

  if (job.isPending) {
    return (
      <div className={SHELL} aria-busy="true" aria-label="Stelle wird geladen">
        <ApplySplit>
          <div className="on-petrol bg-petrol-900">
            <div className={cn(COLUMN, JOB_COLUMN_SPLIT, 'space-y-3 pt-6 pb-7')}>
              <Skeleton className="h-9 w-4/5 lg:h-24" />
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-16 w-full" />
            </div>
          </div>
        </ApplySplit>
      </div>
    )
  }

  if (job.isError || !job.data) {
    return (
      <EmptyState
        icon={BriefcaseMedicalIcon}
        title="Diese Stelle ist nicht mehr verfügbar"
        action={
          <Button asChild size="lg">
            <Link to="/stellen">Offene Stellen ansehen</Link>
          </Button>
        }
      >
        Vielleicht wurde sie bereits besetzt. Es gibt weitere offene Stellen.
      </EmptyState>
    )
  }

  if (flow) {
    return (
      <div className={SHELL}>
        <flow.ApplyFlow job={job.data} />
      </div>
    )
  }

  // The same header the form shows: when the form takes over, nothing moves.
  return (
    <div className={SHELL}>
      <ApplySplit ref={jobArea} aria-busy={!flowFailed} aria-label={flowFailed ? undefined : 'Formular wird geladen'}>
        <JobHeader job={job.data} variant="page" embedded={false} compact={false} />
        {flowFailed ? (
          <div className={cn(COLUMN, FORM_COLUMN_SPLIT, 'pt-6 lg:pt-12')}>
            <ErrorNote
              action={
                <Button variant="outline" onClick={() => setFlowFailed(false)}>
                  Erneut versuchen
                </Button>
              }
            >
              Das Formular konnte nicht geladen werden. Bitte prüfe deine Verbindung.
            </ErrorNote>
          </div>
        ) : (
          <FormSkeleton />
        )}
      </ApplySplit>
    </div>
  )
}
