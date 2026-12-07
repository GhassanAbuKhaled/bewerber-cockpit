import { cn } from 'cn'
import { Navigate } from 'react-router'
import { PageLoading } from '@/components/page-loading'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAuth } from '@/lib/auth-context'
import { formatDateTime, formatRelative } from '@/lib/format'
import { LEAD_CATEGORY_LABELS } from '@/lib/labels'
import { useLeads, useProfile, type Lead } from '@/lib/queries'
import { needTone } from '@/lib/score-style'

function NeedBadge({ score }: { score: number | null }) {
  return (
    <span
      className={cn(
        'tabular inline-flex size-11 shrink-0 items-center justify-center rounded-md text-lg font-bold',
        needTone(score).box,
      )}
      aria-label={score === null ? 'Noch kein Bedarfs-Score' : `Bedarfs-Score ${score} von 100`}
    >
      {score ?? '–'}
    </span>
  )
}

function openPositions(lead: Lead) {
  return lead.open_positions === 1 ? '1 offene Stelle' : `${lead.open_positions} offene Stellen`
}

/**
 * Leads: employers with open nursing positions, found by the n8n workflow
 * "Leadflow". Agency staff only; the database enforces that as well (RLS).
 */
export function LeadsPage() {
  const { session } = useAuth()
  const profile = useProfile(session?.user.id)
  const isAgency = profile.data?.role === 'agentur'
  const leads = useLeads(isAgency)

  if (profile.isPending) return <PageLoading />
  if (!isAgency) return <Navigate to="/dashboard" replace />

  const rows = leads.data ?? []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl leading-tight font-bold tracking-tight sm:text-3xl">Leads</h1>
        {leads.data && (
          <p className="tabular text-sm text-muted-foreground">
            {rows.length === 1 ? '1 Arbeitgeber' : `${rows.length} Arbeitgeber`}
          </p>
        )}
      </div>

      <p className="max-w-3xl rounded-lg border bg-card p-4 text-sm">
        Arbeitgeber mit offenen Pflegestellen, sortiert nach Personalbedarf. Die Liste enthält nur Firmendaten: Name,
        Ort, Zahl der offenen Stellen und Quelle. Es werden keine Personen gespeichert und keine Werbe-E-Mails
        verschickt. Die Ansprache entscheidet und übernimmt ein Mensch.
      </p>

      {leads.isPending && (
        <div className="space-y-2" aria-busy="true" aria-label="Leads werden geladen">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      )}

      {leads.isError && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-pen-red-soft p-4">
          <p className="font-medium">Die Leads konnten nicht geladen werden.</p>
          <Button variant="outline" className="mt-3" onClick={() => leads.refetch()}>
            Erneut versuchen
          </Button>
        </div>
      )}

      {leads.data && rows.length === 0 && (
        <p className="rounded-lg border bg-card p-6">
          Noch keine Leads. Der n8n-Workflow „Leadflow“ füllt diese Liste, sobald er das erste Mal gelaufen ist.
        </p>
      )}

      {rows.length > 0 && (
        <>
          {/* Phone: one card per employer */}
          <ul className="space-y-2 md:hidden">
            {rows.map((lead) => (
              <li key={lead.id} className={cn('rounded-lg border border-l-4 bg-card p-3', needTone(lead.need_score).edge)}>
                <div className="flex items-start gap-3">
                  <NeedBadge score={lead.need_score} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{lead.employer_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {LEAD_CATEGORY_LABELS[lead.category] ?? lead.category} · {lead.city}
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-sm">
                  <span className={cn('font-bold', needTone(lead.need_score).text)}>
                    {needTone(lead.need_score).label}
                  </span>
                  <span className="tabular"> · {openPositions(lead)}</span>
                </p>
                {lead.reasoning && <p className="mt-1 text-sm">{lead.reasoning}</p>}
                <p className="mt-2 text-sm text-muted-foreground">
                  Quelle: {lead.source} · zuletzt gesehen {formatRelative(lead.last_seen_at)}
                </p>
              </li>
            ))}
          </ul>

          {/* Desktop: table */}
          <div className="hidden rounded-lg border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Bedarf</TableHead>
                  <TableHead>Arbeitgeber</TableHead>
                  <TableHead className="w-28">Offene Stellen</TableHead>
                  <TableHead>Einschätzung der KI</TableHead>
                  <TableHead className="w-48">Quelle</TableHead>
                  <TableHead className="w-32">Zuletzt gesehen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((lead) => (
                  <TableRow key={lead.id} className="align-top">
                    <TableCell className={cn('border-l-4', needTone(lead.need_score).edge)}>
                      <NeedBadge score={lead.need_score} />
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <p className="font-bold">{lead.employer_name}</p>
                      <p className="text-muted-foreground">
                        {LEAD_CATEGORY_LABELS[lead.category] ?? lead.category} · {lead.city}
                      </p>
                    </TableCell>
                    <TableCell className="tabular">{lead.open_positions}</TableCell>
                    <TableCell className="max-w-md whitespace-normal">
                      <p className={cn('font-bold', needTone(lead.need_score).text)}>{needTone(lead.need_score).label}</p>
                      {lead.reasoning && <p>{lead.reasoning}</p>}
                    </TableCell>
                    <TableCell className="whitespace-normal text-muted-foreground">{lead.source}</TableCell>
                    <TableCell className="whitespace-normal text-muted-foreground">
                      <time dateTime={lead.last_seen_at} title={formatDateTime(lead.last_seen_at)}>
                        {formatRelative(lead.last_seen_at)}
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
