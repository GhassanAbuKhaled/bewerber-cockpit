import { cn } from 'cn'
import { Columns3Icon, InboxIcon, LayoutListIcon, SearchIcon, SearchXIcon } from 'lucide-react'
import * as m from 'motion/react-m'
import { useCallback, useMemo } from 'react'
import { Link, useMatch, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ApplicationDrawer } from '@/components/application-drawer'
import { ApplicationList } from '@/components/application-list'
import { EmptyState, ErrorNote } from '@/components/empty-state'
import { KpiRow } from '@/components/kpi-row'
import { PipelineBoard } from '@/components/pipeline-board'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { fullName } from '@/lib/applicant'
import { isStatus, STATUS_LABELS, STATUSES, type ApplicationStatus } from '@/lib/labels'
import { useApplications, useContactsToday, type Application } from '@/lib/queries'
import { useApplicationsRealtime } from '@/lib/realtime'
import { useArrivalClock } from '@/lib/use-scoring-phase'
import { useStatusMove } from '@/lib/use-status-move'

type Sort = 'eingang' | 'score'
type View = 'liste' | 'pipeline'

const SORT_LABELS: Record<Sort, string> = {
  eingang: 'Neueste zuerst',
  score: 'Höchster Score zuerst',
}

const VIEWS: ReadonlyArray<{ value: View; label: string; icon: typeof LayoutListIcon }> = [
  { value: 'liste', label: 'Liste', icon: LayoutListIcon },
  { value: 'pipeline', label: 'Pipeline', icon: Columns3Icon },
]

export function ApplicationsPage() {
  const applications = useApplications()
  const contactsToday = useContactsToday(true)
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const opened = useMatch('/dashboard/bewerbung/:id')
  const { move, moving } = useStatusMove()

  // New applications and finished scores arrive without a reload.
  useApplicationsRealtime(true)
  useArrivalClock(
    applications.data,
    useCallback((application: Application) => {
      toast('Neue Bewerbung eingegangen', {
        description: `${fullName(application)}, ${application.job?.title ?? ''}`,
        icon: <InboxIcon className="size-4.5 text-petrol-700" />,
      })
    }, []),
  )

  const statusParam = params.get('status') ?? ''
  const status: ApplicationStatus | 'alle' = isStatus(statusParam) ? statusParam : 'alle'
  const jobId = params.get('stelle') ?? 'alle'
  const sort: Sort = params.get('sortierung') === 'score' ? 'score' : 'eingang'
  const search = params.get('suche') ?? ''
  const view: View = params.get('ansicht') === 'pipeline' ? 'pipeline' : 'liste'
  // Filters and view travel with the links, so opening and closing an applicant keeps them.
  const query = params.toString() ? `?${params.toString()}` : ''

  function setParam(key: string, value: string, defaultValue: string) {
    const next = new URLSearchParams(params)
    if (value === defaultValue) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  // A card that was just dropped already shows in its new lane.
  const all = useMemo(
    () =>
      (applications.data ?? []).map((application) =>
        moving[application.id] ? { ...application, status: moving[application.id] } : application,
      ),
    [applications.data, moving],
  )

  const jobs = useMemo(() => {
    const byId = new Map<string, string>()
    for (const application of all) {
      if (application.job) byId.set(application.job.id, application.job.title)
    }
    return [...byId].map(([id, title]) => ({ id, title }))
  }, [all])

  // Counts per status respect the job filter and the search, but not the status filter itself.
  const matchingJobAndSearch = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return all.filter(
      (application) =>
        (jobId === 'alle' || application.job_id === jobId) &&
        (needle === '' || fullName(application).toLowerCase().includes(needle)),
    )
  }, [all, jobId, search])

  const listed = useMemo(() => {
    const rows = matchingJobAndSearch.filter((application) => status === 'alle' || application.status === status)
    if (sort === 'score') {
      // Applications without a score go to the end.
      return [...rows].sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
    }
    return rows
  }, [matchingJobAndSearch, status, sort])

  // The lanes are the status filter of the pipeline.
  const visible = view === 'pipeline' ? matchingJobAndSearch : listed
  const filtered = visible.length !== all.length

  const countFor = (value: ApplicationStatus) =>
    matchingJobAndSearch.filter((application) => application.status === value).length

  const openedId = opened?.params.id ?? null

  return (
    <div className="@container space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div>
          <h1 className="display text-4xl">Bewerbungen</h1>
          {/* The chips and lanes show the counts; screen readers hear the result of a filter here. */}
          <p role="status" className="sr-only">
            {applications.data && filtered ? `${visible.length} von ${all.length} Bewerbungen angezeigt` : ''}
          </p>
        </div>

        <div role="group" aria-label="Ansicht" className="flex rounded-xl bg-linen-200 p-1">
          {VIEWS.map((option) => {
            const active = view === option.value
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => setParam('ansicht', option.value, 'liste')}
                className={cn(
                  'focus-ring relative flex h-9 cursor-pointer items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors duration-150',
                  active ? 'text-petrol-900' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {active && (
                  <m.span
                    layoutId="view-pill"
                    className="absolute inset-0 rounded-lg bg-card shadow-raised"
                    transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                  />
                )}
                <option.icon className="relative size-4" aria-hidden="true" />
                <span className="relative">{option.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <KpiRow applications={applications.data} contactsToday={contactsToday.data} />

      <div className="space-y-3">
        {view === 'liste' && (
          <div
            className="scrollbar-none -mx-4 overflow-x-auto px-4"
            role="group"
            aria-label="Nach Status filtern"
          >
            <div className="flex w-max gap-2">
              <FilterChip active={status === 'alle'} onClick={() => setParam('status', 'alle', 'alle')}>
                Alle <span className="tabular opacity-70">{matchingJobAndSearch.length}</span>
              </FilterChip>
              {STATUSES.map((value) => (
                <FilterChip key={value} active={status === value} onClick={() => setParam('status', value, 'alle')}>
                  {STATUS_LABELS[value]} <span className="tabular opacity-70">{countFor(value)}</span>
                </FilterChip>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-[minmax(0,1fr)_auto_auto]">
          <div className="relative col-span-2 @2xl:col-span-1">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Nach Namen suchen"
              placeholder="Nach Namen suchen"
              className="border-linen-300 pl-9 text-base md:text-sm"
              value={search}
              onChange={(event) => setParam('suche', event.target.value, '')}
            />
          </div>
          <Select value={jobId} onValueChange={(value) => setParam('stelle', value, 'alle')}>
            <SelectTrigger
              className={cn('w-full @2xl:w-72', view === 'pipeline' && 'col-span-2 @2xl:col-span-1')}
              aria-label="Nach Stelle filtern"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="alle">Alle Stellen</SelectItem>
              {jobs.map((job) => (
                <SelectItem key={job.id} value={job.id}>
                  {job.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {view === 'liste' && (
            <Select value={sort} onValueChange={(value) => setParam('sortierung', value, 'eingang')}>
              <SelectTrigger className="w-full @2xl:w-56" aria-label="Sortierung">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(SORT_LABELS) as Sort[]).map((value) => (
                  <SelectItem key={value} value={value}>
                    {SORT_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {applications.isPending && <ListSkeleton />}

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
          <EmptyState
            icon={InboxIcon}
            title="Noch keine Bewerbungen"
            action={
              <Button asChild>
                <Link to="/live">Live-Demo öffnen</Link>
              </Button>
            }
          >
            Sobald sich jemand über das Kurzformular bewirbt, erscheint die Bewerbung hier. In der Live-Demo können Sie
            es ausprobieren.
          </EmptyState>
        </div>
      )}

      {applications.data && all.length > 0 && visible.length === 0 && (
        <div className="rounded-2xl border border-linen-300 bg-card">
          <EmptyState
            icon={SearchXIcon}
            title="Keine Bewerbung passt zu diesen Filtern"
            action={
              <Button
                variant="outline"
                onClick={() => setParams(view === 'pipeline' ? { ansicht: 'pipeline' } : {}, { replace: true })}
              >
                Filter zurücksetzen
              </Button>
            }
          />
        </div>
      )}

      {visible.length > 0 &&
        (view === 'pipeline' ? (
          <PipelineBoard
            applications={visible}
            onMove={(application, next) => void move({ id: application.id, status: application.status, name: fullName(application) }, next)}
            onOpen={(application) => navigate(`/dashboard/bewerbung/${application.id}${query}`)}
          />
        ) : (
          <ApplicationList
            // Changing a filter shows a different list; it should not animate like arriving rows.
            key={`${status}|${jobId}|${sort}|${search}`}
            applications={visible}
            hrefFor={(application) => `/dashboard/bewerbung/${application.id}${query}`}
          />
        ))}

      <ApplicationDrawer
        applicationId={openedId}
        preview={openedId ? all.find((application) => application.id === openedId) : undefined}
        onClose={() => navigate(`/dashboard${query}`)}
      />
    </div>
  )
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      className="overflow-hidden rounded-2xl border border-linen-300 bg-card"
      aria-busy="true"
      aria-label="Bewerbungen werden geladen"
    >
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 border-b border-linen-300 px-5 py-4 last:border-b-0">
          <Skeleton className="size-12 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3.5 w-3/4" />
          </div>
          <Skeleton className="hidden h-9 w-32 sm:block" />
        </div>
      ))}
    </div>
  )
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'focus-ring flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors duration-150',
        active
          ? 'border-petrol-700 bg-petrol-700 text-white'
          : 'border-linen-300 bg-card text-foreground hover:border-petrol-300 hover:bg-petrol-50',
      )}
    >
      {children}
    </button>
  )
}
