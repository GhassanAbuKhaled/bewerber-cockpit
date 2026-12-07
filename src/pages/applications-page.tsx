import { cn } from 'cn'
import { SearchIcon } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { RecommendationLabel, ScoreBadge } from '@/components/score-badge'
import { ScoringState } from '@/components/scoring-state'
import { StatusSelect } from '@/components/status-select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime, formatRelative } from '@/lib/format'
import { isStatus, STATUS_LABELS, STATUSES, type ApplicationStatus } from '@/lib/labels'
import { useApplications, type Application } from '@/lib/queries'
import { recommendationEdge } from '@/lib/score-style'

type Sort = 'eingang' | 'score'

const SORT_LABELS: Record<Sort, string> = {
  eingang: 'Neueste zuerst',
  score: 'Höchster Score zuerst',
}

function fullName(application: Application) {
  return `${application.first_name} ${application.last_name}`
}

export function ApplicationsPage() {
  const applications = useApplications()
  const [params, setParams] = useSearchParams()

  const statusParam = params.get('status') ?? ''
  const status: ApplicationStatus | 'alle' = isStatus(statusParam) ? statusParam : 'alle'
  const jobId = params.get('stelle') ?? 'alle'
  const sort: Sort = params.get('sortierung') === 'score' ? 'score' : 'eingang'
  const search = params.get('suche') ?? ''

  function setParam(key: string, value: string, defaultValue: string) {
    const next = new URLSearchParams(params)
    if (value === defaultValue) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  const all = useMemo(() => applications.data ?? [], [applications.data])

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

  const visible = useMemo(() => {
    const rows = matchingJobAndSearch.filter((application) => status === 'alle' || application.status === status)
    if (sort === 'score') {
      // Applications without a score go to the end.
      return [...rows].sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
    }
    return rows
  }, [matchingJobAndSearch, status, sort])

  const countFor = (value: ApplicationStatus) =>
    matchingJobAndSearch.filter((application) => application.status === value).length

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl leading-tight font-bold tracking-tight sm:text-3xl">Bewerbungen</h1>
        {applications.data && (
          <p className="tabular text-sm text-muted-foreground">
            {visible.length} von {all.length} angezeigt
          </p>
        )}
      </div>

      <div className="space-y-3">
        <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]" role="group" aria-label="Nach Status filtern">
          <div className="flex w-max gap-2">
            <FilterChip active={status === 'alle'} onClick={() => setParam('status', 'alle', 'alle')}>
              Alle <span className="tabular">{matchingJobAndSearch.length}</span>
            </FilterChip>
            {STATUSES.map((value) => (
              <FilterChip key={value} active={status === value} onClick={() => setParam('status', value, 'alle')}>
                {STATUS_LABELS[value]} <span className="tabular">{countFor(value)}</span>
              </FilterChip>
            ))}
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Nach Namen suchen"
              placeholder="Nach Namen suchen"
              className="h-10 bg-card pl-9 text-base md:text-sm"
              value={search}
              onChange={(event) => setParam('suche', event.target.value, '')}
            />
          </div>
          <Select value={jobId} onValueChange={(value) => setParam('stelle', value, 'alle')}>
            <SelectTrigger className="w-full bg-card data-[size=default]:h-10 sm:w-72" aria-label="Nach Stelle filtern">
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
          <Select value={sort} onValueChange={(value) => setParam('sortierung', value, 'eingang')}>
            <SelectTrigger className="w-full bg-card data-[size=default]:h-10 sm:w-56" aria-label="Sortierung">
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
        </div>
      </div>

      {applications.isPending && (
        <div className="space-y-2" aria-busy="true" aria-label="Bewerbungen werden geladen">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}

      {applications.isError && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-pen-red-soft p-4">
          <p className="font-medium">Die Bewerbungen konnten nicht geladen werden.</p>
          <Button variant="outline" className="mt-3" onClick={() => applications.refetch()}>
            Erneut versuchen
          </Button>
        </div>
      )}

      {applications.data && visible.length === 0 && (
        <div className="rounded-lg border bg-card p-6">
          {all.length === 0 ? (
            <p>Noch keine Bewerbungen. Sobald sich jemand über das Kurzformular bewirbt, erscheint die Bewerbung hier.</p>
          ) : (
            <>
              <p>Keine Bewerbung passt zu diesen Filtern.</p>
              <Button variant="outline" className="mt-3" onClick={() => setParams({}, { replace: true })}>
                Filter zurücksetzen
              </Button>
            </>
          )}
        </div>
      )}

      {visible.length > 0 && (
        <>
          {/* Phone: one card per application */}
          <ul className="space-y-2 md:hidden">
            {visible.map((application) => (
              <li
                key={application.id}
                className={cn(
                  'rounded-lg border border-l-4 bg-card',
                  recommendationEdge(application.ai_recommendation, application.scoring_status),
                )}
              >
                <Link to={`/dashboard/bewerbung/${application.id}`} className="block rounded-lg p-3">
                  <div className="flex items-start gap-3">
                    <ScoreBadge score={application.score} recommendation={application.ai_recommendation} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate font-bold">{fullName(application)}</p>
                        <p className="shrink-0 text-sm text-muted-foreground">{STATUS_LABELS[application.status as ApplicationStatus] ?? application.status}</p>
                      </div>
                      <p className="truncate text-sm text-muted-foreground">{application.job?.title}</p>
                    </div>
                  </div>
                  {application.ai_summary && <p className="mt-2 line-clamp-2 text-sm">{application.ai_summary}</p>}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <ScoringState
                      scoringStatus={application.scoring_status}
                      scoredAt={application.scored_at}
                      scoredBy={application.scored_by}
                    />
                    <time dateTime={application.created_at} className="text-sm text-muted-foreground">
                      Eingang {formatRelative(application.created_at)}
                    </time>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {/* Desktop: table */}
          <div className="hidden rounded-lg border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Score</TableHead>
                  <TableHead>Name und Stelle</TableHead>
                  <TableHead>KI-Zusammenfassung</TableHead>
                  <TableHead className="w-40">Status</TableHead>
                  <TableHead className="w-32">Eingang</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((application) => (
                  <TableRow key={application.id} className="align-top">
                    <TableCell
                      className={cn(
                        'border-l-4',
                        recommendationEdge(application.ai_recommendation, application.scoring_status),
                      )}
                    >
                      <ScoreBadge score={application.score} recommendation={application.ai_recommendation} />
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <Link
                        to={`/dashboard/bewerbung/${application.id}`}
                        className="rounded-sm font-bold text-primary underline-offset-4 hover:underline"
                      >
                        {fullName(application)}
                      </Link>
                      <p className="text-muted-foreground">{application.job?.title}</p>
                      <RecommendationLabel recommendation={application.ai_recommendation} />
                    </TableCell>
                    <TableCell className="max-w-md whitespace-normal">
                      {application.ai_summary && <p className="mb-1.5 line-clamp-3">{application.ai_summary}</p>}
                      <ScoringState
                        scoringStatus={application.scoring_status}
                        scoredAt={application.scored_at}
                        scoredBy={application.scored_by}
                      />
                    </TableCell>
                    <TableCell>
                      <StatusSelect
                        applicationId={application.id}
                        status={application.status}
                        name={fullName(application)}
                        className="w-36 bg-card data-[size=default]:h-9"
                      />
                    </TableCell>
                    <TableCell className="whitespace-normal text-muted-foreground">
                      <time dateTime={application.created_at} title={formatDateTime(application.created_at)}>
                        {formatRelative(application.created_at)}
                      </time>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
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
        'flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-card text-foreground hover:bg-muted',
      )}
    >
      {children}
    </button>
  )
}
