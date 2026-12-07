import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { usePublicJobs } from '@/lib/queries'

export function JobsPage() {
  const jobs = usePublicJobs()

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-3xl leading-tight font-bold tracking-tight text-balance sm:text-4xl">
          In 60 Sekunden bewerben. Ohne Lebenslauf.
        </h1>
        <p className="max-w-prose text-lg text-muted-foreground">
          Stelle auswählen, ein paar kurze Fragen beantworten, fertig. Die Einrichtung meldet sich bei
          Ihnen.
        </p>
      </div>

      <section aria-labelledby="open-jobs" className="space-y-3">
        <h2 id="open-jobs" className="text-xl font-bold">
          Offene Stellen
        </h2>

        {jobs.isPending && (
          <div className="space-y-3" aria-busy="true" aria-label="Stellen werden geladen">
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
        )}

        {jobs.isError && (
          <div role="alert" className="rounded-lg border border-destructive/40 bg-pen-red-soft p-4">
            <p className="font-medium">Die Stellen konnten nicht geladen werden.</p>
            <Button variant="outline" className="mt-3" onClick={() => jobs.refetch()}>
              Erneut versuchen
            </Button>
          </div>
        )}

        {jobs.data?.length === 0 && (
          <p className="rounded-lg border bg-card p-4 text-muted-foreground">
            Im Moment ist keine Stelle ausgeschrieben. Schauen Sie bald wieder vorbei.
          </p>
        )}

        <ul className="space-y-3">
          {jobs.data?.map((job) => (
            <li key={job.id} className="rounded-lg border bg-card p-4 sm:p-5">
              <h3 className="text-lg leading-snug font-bold">{job.title}</h3>
              <p className="mt-0.5 text-muted-foreground">
                {job.client?.name}, {job.city}
              </p>
              <p className="mt-3 max-w-prose">{job.description}</p>
              <Button asChild className="mt-4 h-12 w-full px-5 text-base sm:w-auto">
                <Link to={`/bewerben/${job.id}`}>Jetzt bewerben</Link>
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
