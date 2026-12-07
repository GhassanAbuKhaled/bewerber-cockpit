import { ArrowLeftIcon, Loader2Icon, MessageCircleIcon, RefreshCwIcon, Trash2Icon } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { EMPLOYMENT_TYPE_LABELS, JOB_GROUP_LABELS } from '@shared/application-schema.ts'
import { RecommendationLabel, ScoreBadge } from '@/components/score-badge'
import { ScoringState } from '@/components/scoring-state'
import { StatusSelect } from '@/components/status-select'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/lib/auth-context'
import { formatDate, formatDateTime, formatPhone } from '@/lib/format'
import {
  useApplication,
  useDeleteApplication,
  useLogContact,
  useMessages,
  useProfile,
  useRescore,
  type Application,
} from '@/lib/queries'
import { buildFirstContactMessage, buildWhatsAppLink } from '@/lib/whatsapp'

export function ApplicationDetailPage() {
  const { id } = useParams()
  const application = useApplication(id)

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        Alle Bewerbungen
      </Link>

      {application.isPending && (
        <div className="space-y-3" aria-busy="true" aria-label="Bewerbung wird geladen">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      )}

      {application.isError && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-pen-red-soft p-4 font-medium">
          Die Bewerbung konnte nicht geladen werden.
        </p>
      )}

      {application.isSuccess && !application.data && (
        <div className="rounded-lg border bg-card p-6">
          <h1 className="text-xl font-bold">Bewerbung nicht gefunden</h1>
          <p className="mt-1 text-muted-foreground">
            Sie wurde gelöscht oder gehört nicht zu Ihrer Einrichtung.
          </p>
        </div>
      )}

      {application.data && <ApplicationDetail application={application.data} />}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4 sm:p-5">
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      {children}
    </section>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9.5rem_1fr] gap-2 py-1.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}

function ApplicationDetail({ application }: { application: Application }) {
  const { session } = useAuth()
  const navigate = useNavigate()
  const profile = useProfile(session?.user.id)
  const messages = useMessages(application.id)
  const rescore = useRescore()
  const logContact = useLogContact()
  const deleteApplication = useDeleteApplication()

  const name = `${application.first_name} ${application.last_name}`
  const jobTitle = application.job?.title ?? 'Ihre Wunschstelle'
  const clientName = profile.data?.client?.name ?? ''

  const whatsAppMessage = buildFirstContactMessage({
    firstName: application.first_name,
    jobTitle,
    clientName,
  })
  const whatsAppLink = buildWhatsAppLink(application.phone, whatsAppMessage)

  const scored = application.scoring_status === 'done'

  function onRescore() {
    rescore.mutate(application.id, {
      onSuccess: () => toast.success('Neue Bewertung gestartet. Das Ergebnis erscheint gleich.'),
      onError: (error) => toast.error(error.message),
    })
  }

  // The link itself opens WhatsApp. This only records that it happened.
  function onWhatsAppOpened() {
    logContact.mutate(
      { applicationId: application.id, body: whatsAppMessage },
      {
        onSuccess: () => toast.success('Kontakt protokolliert.'),
        onError: () => toast.error('Der Kontakt konnte nicht protokolliert werden.'),
      },
    )
  }

  function onDelete() {
    deleteApplication.mutate(application.id, {
      onSuccess: () => {
        toast.success(`Bewerbung von ${name} gelöscht.`)
        navigate('/dashboard', { replace: true })
      },
      onError: () => toast.error('Die Bewerbung konnte nicht gelöscht werden.'),
    })
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-bold tracking-tight sm:text-3xl">{name}</h1>
          <p className="text-muted-foreground">{jobTitle}</p>
          <p className="text-sm text-muted-foreground">
            Eingang <time dateTime={application.created_at}>{formatDateTime(application.created_at)}</time>
          </p>
        </div>
        <StatusSelect
          applicationId={application.id}
          status={application.status}
          name={name}
          className="w-44 bg-card data-[size=default]:h-10"
        />
      </div>

      <Section title="KI-Bewertung">
        <div className="flex items-start gap-4">
          <ScoreBadge score={scored ? application.score : null} recommendation={application.ai_recommendation} size="lg" />
          <div className="min-w-0 flex-1 space-y-1.5">
            {scored && (
              <p>
                Empfehlung: <RecommendationLabel recommendation={application.ai_recommendation} />
              </p>
            )}
            <ScoringState
              scoringStatus={application.scoring_status}
              scoredAt={application.scored_at}
              scoredBy={application.scored_by}
            />
            {application.scoring_status === 'pending' && (
              <p className="text-sm text-muted-foreground">
                Die Bewerbung ist gespeichert. Die Bewertung folgt automatisch, sobald der Workflow läuft.
              </p>
            )}
          </div>
        </div>

        {scored && (
          <div className="mt-4 space-y-4">
            {application.ai_summary && <p className="max-w-prose">{application.ai_summary}</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              {application.ai_strengths.length > 0 && (
                <div>
                  <h3 className="mb-1 font-bold">Stärken</h3>
                  <ul className="list-disc space-y-1 pl-5">
                    {application.ai_strengths.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {application.ai_open_questions.length > 0 && (
                <div>
                  <h3 className="mb-1 font-bold">Offene Fragen</h3>
                  <ul className="list-disc space-y-1 pl-5">
                    {application.ai_open_questions.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t pt-4">
          <Button variant="outline" className="h-10" onClick={onRescore} disabled={rescore.isPending}>
            {rescore.isPending ? (
              <Loader2Icon className="animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCwIcon aria-hidden="true" />
            )}
            Erneut bewerten
          </Button>
          <p className="max-w-prose flex-1 basis-64 text-sm text-muted-foreground">
            Die KI bewertet nur fachliche Kriterien der Stelle und sieht weder Namen noch Kontaktdaten. Sie
            gibt eine Empfehlung. Die Entscheidung treffen Sie.
          </p>
        </div>
      </Section>

      <Section title="Kontakt">
        <dl>
          <Fact label="Telefon">
            <a href={`tel:${application.phone}`} className="tabular font-medium text-primary underline-offset-4 hover:underline">
              {formatPhone(application.phone)}
            </a>
          </Fact>
          <Fact label="E-Mail">
            <a href={`mailto:${application.email}`} className="font-medium text-primary underline-offset-4 hover:underline">
              {application.email}
            </a>
          </Fact>
        </dl>

        {whatsAppLink ? (
          <Button asChild className="mt-3 h-12 w-full bg-pen-green text-base text-white hover:bg-pen-green/90 sm:w-auto sm:px-5">
            <a href={whatsAppLink} target="_blank" rel="noopener noreferrer" onClick={onWhatsAppOpened}>
              <MessageCircleIcon aria-hidden="true" />
              Per WhatsApp kontaktieren
            </a>
          </Button>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Für diese Nummer ist kein WhatsApp-Link möglich.</p>
        )}
        <p className="mt-2 max-w-prose text-sm text-muted-foreground">
          Öffnet WhatsApp mit einer vorbereiteten Nachricht. Gesendet wird erst, wenn Sie dort auf Senden
          tippen. Der Kontakt wird protokolliert und eine neue Bewerbung auf „Kontaktiert“ gesetzt.
        </p>

        <h3 className="mt-5 mb-2 font-bold">Kontaktprotokoll</h3>
        {messages.isPending && <Skeleton className="h-16 w-full" />}
        {messages.data?.length === 0 && <p className="text-muted-foreground">Noch kein Kontakt protokolliert.</p>}
        <ul className="space-y-2">
          {messages.data?.map((message) => (
            <li key={message.id} className="rounded-md border bg-background p-3">
              <p className="text-sm text-muted-foreground">
                WhatsApp, <time dateTime={message.created_at}>{formatDateTime(message.created_at)}</time>
              </p>
              <p className="mt-1 whitespace-pre-line">{message.body}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Angaben aus der Kurzbewerbung">
        <dl className="divide-y">
          <Fact label="Berufsgruppe">
            {JOB_GROUP_LABELS[application.job_group as keyof typeof JOB_GROUP_LABELS] ?? application.job_group}
          </Fact>
          <Fact label="Berufserfahrung">
            {application.experience_years === 1 ? '1 Jahr' : `${application.experience_years} Jahre`}
          </Fact>
          <Fact label="Pflegeexamen">{application.has_nursing_exam ? 'Ja' : 'Nein'}</Fact>
          <Fact label="Arbeitszeit">
            {EMPLOYMENT_TYPE_LABELS[application.employment_type as keyof typeof EMPLOYMENT_TYPE_LABELS] ??
              application.employment_type}
          </Fact>
          <Fact label="Führerschein">{application.has_drivers_license ? 'Ja' : 'Nein'}</Fact>
          <Fact label="Frühester Start">{formatDate(application.earliest_start)}</Fact>
          <Fact label="Nachricht">
            {application.message ? (
              <span className="whitespace-pre-line">{application.message}</span>
            ) : (
              <span className="text-muted-foreground">Keine Nachricht</span>
            )}
          </Fact>
          <Fact label="Einwilligung">
            Erteilt am {formatDateTime(application.consent_given_at)} (Fassung {application.consent_version})
          </Fact>
        </dl>
      </Section>

      <Section title="Daten löschen">
        <p className="max-w-prose text-muted-foreground">
          Löscht die Bewerbung mit allen Angaben und dem Kontaktprotokoll endgültig. Ohne Ihr Zutun geschieht
          das automatisch sechs Monate nach Eingang.
        </p>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" className="mt-3 h-10">
              <Trash2Icon aria-hidden="true" />
              Bewerbung löschen
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Bewerbung von {name} löschen?</AlertDialogTitle>
              <AlertDialogDescription>
                Alle Angaben und das Kontaktprotokoll werden endgültig gelöscht. Das lässt sich nicht
                rückgängig machen.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={onDelete} disabled={deleteApplication.isPending}>
                Bewerbung löschen
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Section>
    </>
  )
}
