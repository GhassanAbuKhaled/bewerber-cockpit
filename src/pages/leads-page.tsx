import { cn } from 'cn'
import { Building2Icon, SearchIcon, SearchXIcon, ShieldCheckIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Navigate } from 'react-router'
import { EmptyState, ErrorNote } from '@/components/empty-state'
import { PageLoading } from '@/components/page-loading'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/lib/auth-context'
import { formatDateTime, formatRelative } from '@/lib/format'
import { LEAD_CATEGORY_LABELS } from '@/lib/labels'
import { useLeads, useProfile, type Lead } from '@/lib/queries'
import { NEED_LEVEL_LABELS, NEED_TONE, needLevel, type NeedLevel } from '@/lib/score-style'

const NEED_FILTERS: ReadonlyArray<{ value: NeedLevel | 'alle'; label: string }> = [
  { value: 'alle', label: 'Jeder Bedarf' },
  { value: 'hoch', label: 'Hoch' },
  { value: 'mittel', label: 'Mittel' },
  { value: 'gering', label: 'Gering' },
]

function categoryLabel(lead: Lead) {
  return LEAD_CATEGORY_LABELS[lead.category] ?? lead.category
}

/** Staffing need as a bar: the length is the score, the chip says it in words. */
function NeedBar({ score }: { score: number | null }) {
  const level = needLevel(score)
  return (
    <div
      role="img"
      aria-label={
        score === null
          ? 'Personalbedarf noch nicht bewertet'
          : `Personalbedarf ${score} von 100, ${NEED_LEVEL_LABELS[level]}`
      }
    >
      <div className="flex items-center gap-3">
        <span className="h-2 min-w-16 flex-1 overflow-hidden rounded-full bg-linen-200">
          <span className={cn('block h-full rounded-full', NEED_TONE[level].bar)} style={{ width: `${score ?? 0}%` }} />
        </span>
        <span className="tabular w-7 text-right text-[0.9375rem] font-semibold">{score ?? '–'}</span>
      </div>
      <span
        className={cn(
          'mt-1.5 inline-flex h-6 items-center rounded-full px-2.5 text-[0.8125rem] font-medium',
          NEED_TONE[level].chip,
        )}
      >
        {NEED_LEVEL_LABELS[level]}
      </span>
    </div>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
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

/**
 * Leads: employers with open nursing positions, found by the n8n workflow
 * "Leadflow". Agency staff only; the database enforces that as well (RLS).
 */
export function LeadsPage() {
  const { session } = useAuth()
  const profile = useProfile(session?.user.id)
  const isAgency = profile.data?.role === 'agentur'
  const leads = useLeads(isAgency)
  const [category, setCategory] = useState('alle')
  const [need, setNeed] = useState<NeedLevel | 'alle'>('alle')
  const [search, setSearch] = useState('')

  const rows = useMemo(() => leads.data ?? [], [leads.data])

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const lead of rows) counts.set(lead.category, (counts.get(lead.category) ?? 0) + 1)
    return [...counts].map(([value, count]) => ({ value, count, label: LEAD_CATEGORY_LABELS[value] ?? value }))
  }, [rows])

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return rows.filter(
      (lead) =>
        (category === 'alle' || lead.category === category) &&
        (need === 'alle' || needLevel(lead.need_score) === need) &&
        (needle === '' || `${lead.employer_name} ${lead.city}`.toLowerCase().includes(needle)),
    )
  }, [rows, category, need, search])

  if (profile.isPending) return <PageLoading />
  if (!isAgency) return <Navigate to="/dashboard" replace />

  const highNeed = rows.filter((lead) => needLevel(lead.need_score) === 'hoch').length
  const openPositions = rows.reduce((sum, lead) => sum + lead.open_positions, 0)
  const filtered = category !== 'alle' || need !== 'alle' || search.trim() !== ''

  function resetFilters() {
    setCategory('alle')
    setNeed('alle')
    setSearch('')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-4xl">Leads</h1>
        <p className="mt-2 max-w-2xl leading-relaxed text-muted-foreground">
          Arbeitgeber mit offenen Pflegestellen, sortiert nach Personalbedarf.
        </p>
      </div>

      <dl className="grid grid-cols-3 overflow-hidden rounded-2xl border border-linen-300 bg-card">
        {[
          { label: 'Arbeitgeber', value: leads.data ? rows.length : undefined },
          { label: 'Mit hohem Bedarf', value: leads.data ? highNeed : undefined },
          { label: 'Offene Stellen', value: leads.data ? openPositions : undefined },
        ].map((item, index) => (
          <div key={item.label} className={cn('px-4 py-4 sm:px-5 sm:py-5', index > 0 && 'border-l border-linen-300')}>
            <dt className="text-sm text-muted-foreground">{item.label}</dt>
            <dd className="tabular display mt-1 h-10 text-[2.25rem] leading-10">
              {item.value === undefined ? <Skeleton className="mt-1 h-8 w-12" /> : item.value}
            </dd>
          </div>
        ))}
      </dl>

      <p className="flex max-w-3xl gap-3 text-sm leading-relaxed text-muted-foreground">
        <ShieldCheckIcon className="mt-0.5 size-4.5 shrink-0 text-petrol-700" aria-hidden="true" />
        <span>
          Die Liste enthält nur Firmendaten: Name, Ort, Zahl der offenen Stellen und Quelle. Es werden keine Personen
          gespeichert und keine Werbe-E-Mails verschickt. Die Ansprache entscheidet und übernimmt ein Mensch.
        </span>
      </p>

      <div className="space-y-3">
        <div
          className="scrollbar-none -mx-4 overflow-x-auto px-4"
          role="group"
          aria-label="Nach Art der Einrichtung filtern"
        >
          <div className="flex w-max gap-2">
            <Chip active={category === 'alle'} onClick={() => setCategory('alle')}>
              Alle <span className="tabular opacity-70">{rows.length}</span>
            </Chip>
            {categories.map((item) => (
              <Chip key={item.value} active={category === item.value} onClick={() => setCategory(item.value)}>
                {item.label} <span className="tabular opacity-70">{item.count}</span>
              </Chip>
            ))}
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="relative">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Nach Arbeitgeber oder Ort suchen"
              placeholder="Arbeitgeber oder Ort suchen"
              className="border-linen-300 pl-9 text-base md:text-sm"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div role="group" aria-label="Nach Personalbedarf filtern" className="flex rounded-xl bg-linen-200 p-1">
            {NEED_FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={need === option.value}
                onClick={() => setNeed(option.value)}
                className={cn(
                  'focus-ring h-8 flex-1 cursor-pointer rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150',
                  need === option.value
                    ? 'bg-card text-petrol-900 shadow-raised'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {leads.isPending && (
        <div className="space-y-2" aria-busy="true" aria-label="Leads werden geladen">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      )}

      {leads.isError && (
        <ErrorNote
          action={
            <Button variant="outline" onClick={() => leads.refetch()}>
              Erneut versuchen
            </Button>
          }
        >
          Die Leads konnten nicht geladen werden.
        </ErrorNote>
      )}

      {leads.data && rows.length === 0 && (
        <div className="rounded-2xl border border-linen-300 bg-card">
          <EmptyState icon={Building2Icon} title="Noch keine Leads">
            Der n8n-Workflow „Leadflow“ füllt diese Liste, sobald er das erste Mal gelaufen ist.
          </EmptyState>
        </div>
      )}

      {rows.length > 0 && visible.length === 0 && (
        <div className="rounded-2xl border border-linen-300 bg-card">
          <EmptyState
            icon={SearchXIcon}
            title="Kein Arbeitgeber passt zu diesen Filtern"
            action={
              <Button variant="outline" onClick={resetFilters}>
                Filter zurücksetzen
              </Button>
            }
          />
        </div>
      )}

      {visible.length > 0 && (
        <>
          {filtered && (
            <p className="tabular text-sm text-muted-foreground">
              {visible.length} von {rows.length} angezeigt
            </p>
          )}

          {/* Phone: one card per employer */}
          <ul className="space-y-2 md:hidden">
            {visible.map((lead) => (
              <li key={lead.id} className="rounded-2xl border border-linen-300 bg-card p-4">
                <p className="leading-snug font-semibold">{lead.employer_name}</p>
                <p className="text-sm text-muted-foreground">
                  {categoryLabel(lead)}, {lead.city}
                </p>
                <div className="mt-3">
                  <NeedBar score={lead.need_score} />
                </div>
                {lead.reasoning && <p className="mt-3 text-sm leading-snug">{lead.reasoning}</p>}
                <p className="tabular mt-3 text-[0.8125rem] text-muted-foreground">
                  {lead.open_positions === 1 ? '1 offene Stelle' : `${lead.open_positions} offene Stellen`}, zuletzt
                  gesehen {formatRelative(lead.last_seen_at)}
                </p>
              </li>
            ))}
          </ul>

          {/* Desktop: table */}
          <div className="hidden overflow-hidden rounded-2xl border border-linen-300 bg-card md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-linen-300 text-[0.8125rem] text-muted-foreground">
                  <th scope="col" className="py-3 pr-4 pl-5 font-medium">
                    Arbeitgeber
                  </th>
                  <th scope="col" className="w-56 px-4 py-3 font-medium">
                    Personalbedarf
                  </th>
                  <th scope="col" className="w-32 px-4 py-3 text-right font-medium whitespace-nowrap">
                    Offene Stellen
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Einschätzung der KI
                  </th>
                  <th scope="col" className="w-40 py-3 pr-5 pl-4 font-medium">
                    Zuletzt gesehen
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((lead) => (
                  <tr
                    key={lead.id}
                    className="border-b border-linen-300 align-top transition-colors duration-150 last:border-b-0 hover:bg-petrol-50/60"
                  >
                    <td className="py-4 pr-4 pl-5">
                      <p className="text-[0.9375rem] font-semibold">{lead.employer_name}</p>
                      <p className="mt-0.5 text-muted-foreground">
                        {categoryLabel(lead)}, {lead.city}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <NeedBar score={lead.need_score} />
                    </td>
                    <td className="tabular px-4 py-4 text-right text-[0.9375rem] font-semibold">
                      {lead.open_positions}
                    </td>
                    <td className="max-w-md px-4 py-4 leading-snug text-pretty">{lead.reasoning}</td>
                    <td className="py-4 pr-5 pl-4 text-muted-foreground">
                      <time dateTime={lead.last_seen_at} title={formatDateTime(lead.last_seen_at)}>
                        {formatRelative(lead.last_seen_at)}
                      </time>
                      <p className="mt-0.5 text-[0.8125rem]">{lead.source}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
