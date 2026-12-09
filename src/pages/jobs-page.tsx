import { BriefcaseMedicalIcon, MapPinIcon } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { EmptyState, ErrorNote } from '@/components/empty-state'
import { PageBand } from '@/components/public-layout'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { CLIENT_TYPE_LABELS } from '@/lib/labels'
import { loadApplyFlow } from '@/lib/load-apply-flow'
import { usePublicJobs } from '@/lib/queries'

export function JobsPage() {
  const jobs = usePublicJobs()

  // The next tap opens the form: fetch its code as soon as the list is on screen.
  const listShown = jobs.isSuccess
  useEffect(() => {
    if (!listShown) return
    const timer = window.setTimeout(() => void loadApplyFlow(), 150)
    return () => window.clearTimeout(timer)
  }, [listShown])

  return (
    <>
      <PageBand title="In 60 Sekunden bewerben. Ohne Lebenslauf.">
        Stelle auswählen, ein paar kurze Fragen beantworten, fertig. Die Einrichtung meldet sich bei dir.
      </PageBand>

      <section aria-labelledby="open-jobs" className="mx-auto w-full max-w-5xl px-5 py-8">
        <h2 id="open-jobs" className="display text-2xl">
          Offene Stellen
        </h2>

        <div className="mt-5">
          {jobs.isPending && (
            <div className="space-y-3" aria-busy="true" aria-label="Stellen werden geladen">
              <Skeleton className="h-40 w-full rounded-2xl" />
              <Skeleton className="h-40 w-full rounded-2xl" />
            </div>
          )}

          {jobs.isError && (
            <ErrorNote
              action={
                <Button variant="outline" onClick={() => jobs.refetch()}>
                  Erneut versuchen
                </Button>
              }
            >
              Die Stellen konnten nicht geladen werden.
            </ErrorNote>
          )}

          {jobs.data?.length === 0 && (
            <EmptyState icon={BriefcaseMedicalIcon} title="Im Moment ist keine Stelle ausgeschrieben">
              Schau bald wieder vorbei.
            </EmptyState>
          )}

          <ul className="space-y-3">
            {jobs.data?.map((job) => (
              <li
                key={job.id}
                className="grid gap-x-8 gap-y-4 rounded-2xl border border-linen-300 bg-card p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6"
              >
                <div className="min-w-0">
                  <h3 className="display text-[1.375rem]">{job.title}</h3>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9375rem] text-muted-foreground">
                    <span>
                      {job.client?.name}
                      {job.client && CLIENT_TYPE_LABELS[job.client.type]
                        ? `, ${CLIENT_TYPE_LABELS[job.client.type]}`
                        : ''}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPinIcon className="size-4" aria-hidden="true" />
                      {job.city}
                    </span>
                  </p>
                  <p className="mt-3 max-w-prose leading-relaxed">{job.description}</p>
                </div>
                <Button asChild size="touch" className="w-full sm:w-auto">
                  <Link to={`/bewerben/${job.id}`}>Jetzt bewerben</Link>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}
