import { useQueryClient } from '@tanstack/react-query'
import {
  CheckIcon,
  CircleHelpIcon,
  Loader2Icon,
  MailIcon,
  MessageCircleIcon,
  PhoneIcon,
  RefreshCwIcon,
  Trash2Icon,
  UserRoundIcon,
  XIcon,
} from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { Dialog } from 'radix-ui'
import { useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { EMPLOYMENT_TYPE_LABELS, JOB_GROUP_LABELS } from '@shared/application-schema.ts'
import { EmptyState, ErrorNote } from '@/components/empty-state'
import { RecommendationChip, ScoreSlot } from '@/components/score-ring'
import { ScoringState } from '@/components/scoring-state'
import { StatusSelect } from '@/components/status-select'
import { Timeline } from '@/components/timeline'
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
import { markScoringStarted } from '@/lib/scoring-clock'
import { buildTimeline } from '@/lib/timeline'
import { buildFirstContactMessage, buildWhatsAppLink } from '@/lib/whatsapp'

interface ApplicationDrawerProps {
  /** The applicant to show. Null closes the drawer. */
  applicationId: string | null
  /** The row from the list, shown at once while the full record loads. */
  preview?: Application
  onClose: () => void
}

/** The applicant in a panel that slides over the list: the list stays where it was. */
export function ApplicationDrawer({ applicationId, preview, onClose }: ApplicationDrawerProps) {
  // While the panel slides out it still shows the applicant it was opened for.
  const [shownId, setShownId] = useState(applicationId)
  if (applicationId && applicationId !== shownId) setShownId(applicationId)
  // The drawer is opened by a route or by state, not by a Radix trigger: remember who had the focus.
  const opener = useRef<HTMLElement | null>(null)

  return (
    <Dialog.Root open={applicationId !== null} onOpenChange={(open) => !open && onClose()}>
      <AnimatePresence>
        {applicationId !== null && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <m.div
                className="fixed inset-0 z-50 bg-petrol-950/40"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              />
            </Dialog.Overlay>
            <Dialog.Content
              asChild
              forceMount
              aria-describedby={undefined}
              onOpenAutoFocus={() => {
                opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
              }}
              onCloseAutoFocus={(event) => {
                if (!opener.current?.isConnected) return
                event.preventDefault()
                opener.current.focus()
              }}
            >
              <m.div
                className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[35rem] flex-col bg-linen shadow-float outline-none"
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ duration: 0.26, ease: [0.2, 0, 0, 1] }}
              >
                {shownId && <DrawerBody key={shownId} id={shownId} preview={preview} onClose={onClose} />}
              </m.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}

function CloseButton() {
  return (
    <Dialog.Close asChild>
      <Button variant="ghost" size="icon" aria-label="Schließen">
        <XIcon className="size-5" aria-hidden="true" />
      </Button>
    </Dialog.Close>
  )
}

function DrawerBody({ id, preview, onClose }: { id: string; preview?: Application; onClose: () => void }) {
  const query = useApplication(id)
  const application = query.data ?? (query.isPending && preview?.id === id ? preview : undefined)

  if (application) return <ApplicantPanel application={application} onClose={onClose} />

  return (
    <>
      <div className="flex items-center justify-between border-b border-linen-300 bg-card px-5 py-3">
        <Dialog.Title className="text-sm font-medium text-muted-foreground">Bewerbung</Dialog.Title>
        <CloseButton />
      </div>
      <div className="flex-1 overflow-y-auto p-5">
        {query.isPending && (
          <div className="space-y-4" aria-busy="true" aria-label="Bewerbung wird geladen">
            <div className="flex gap-4">
              <Skeleton className="size-20 rounded-full" />
              <div className="flex-1 space-y-2.5 pt-2">
                <Skeleton className="h-8 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-44 w-full rounded-xl" />
          </div>
        )}
        {query.isError && (
          <ErrorNote
            action={
              <Button variant="outline" onClick={() => query.refetch()}>
                Erneut versuchen
              </Button>
            }
          >
            Die Bewerbung konnte nicht geladen werden.
          </ErrorNote>
        )}
        {query.isSuccess && !query.data && (
          <EmptyState icon={UserRoundIcon} title="Bewerbung nicht gefunden">
            Sie wurde gelöscht oder gehört nicht zu Ihrer Einrichtung.
          </EmptyState>
        )}
      </div>
    </>
  )
}

function Section({
  title,
  action,
  children,
}: {
  title: string
  /** A small control for the whole section, at the end of its heading. */
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="border-t border-linen-300 px-5 py-6">
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <h3 className="text-[0.9375rem] font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function Fact({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={wide ? 'col-span-2' : undefined}>
      <dt className="text-[0.8125rem] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 min-w-0 break-words">{children}</dd>
    </div>
  )
}

function ApplicantPanel({ application, onClose }: { application: Application; onClose: () => void }) {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const profile = useProfile(session?.user.id)
  const messages = useMessages(application.id)
  const rescore = useRescore()
  const logContact = useLogContact()
  const deleteApplication = useDeleteApplication()

  const name = `${application.first_name} ${application.last_name}`
  const jobTitle = application.job?.title ?? 'Ihre Wunschstelle'
  const clientName = profile.data?.client?.name ?? ''
  const scored = application.scoring_status === 'done'

  const whatsAppMessage = buildFirstContactMessage({ firstName: application.first_name, jobTitle, clientName })
  const whatsAppLink = buildWhatsAppLink(application.phone, whatsAppMessage)

  const events = useMemo(() => buildTimeline(application, messages.data ?? []), [application, messages.data])

  function onRescore() {
    rescore.mutate(application.id, {
      onSuccess: () => {
        // The 20 seconds of "KI bewertet …" start with this click.
        markScoringStarted(application.id)
        toast.success('Neue Bewertung gestartet', { description: 'Das Ergebnis erscheint gleich.' })
      },
      onError: (error) => toast.error(error.message),
    })
  }

  // The link itself opens WhatsApp. This only records that it happened.
  function onWhatsAppOpened() {
    logContact.mutate(
      { applicationId: application.id, body: whatsAppMessage },
      {
        onSuccess: () => toast.success('Kontakt protokolliert', { description: name }),
        onError: () => toast.error('Der Kontakt konnte nicht protokolliert werden.'),
      },
    )
  }

  function onDelete() {
    deleteApplication.mutate(application.id, {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: ['contacts-today'] })
        toast.success(`Bewerbung von ${name} gelöscht`)
        onClose()
      },
      onError: () => toast.error('Die Bewerbung konnte nicht gelöscht werden.'),
    })
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-linen-300 bg-card py-2.5 pr-3 pl-5">
        <StatusSelect
          applicationId={application.id}
          status={application.status}
          name={name}
          className="w-40 data-[size=default]:h-9"
        />
        <CloseButton />
      </div>

      <div className="scrollbar-quiet flex-1 overflow-y-auto">
        <div className="bg-card px-5 pt-6 pb-6">
          <div className="flex items-center gap-5">
            <ScoreSlot application={application} size="lg" revealOnMount />
            <div className="min-w-0">
              <Dialog.Title className="display text-[1.875rem] break-words">{name}</Dialog.Title>
              <p className="mt-1 text-muted-foreground">{jobTitle}</p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {whatsAppLink ? (
              <Button asChild variant="whatsapp" size="lg" className="w-full min-w-0 sm:w-auto sm:flex-1">
                <a href={whatsAppLink} target="_blank" rel="noopener noreferrer" onClick={onWhatsAppOpened}>
                  <MessageCircleIcon className="size-5" aria-hidden="true" />
                  Per WhatsApp kontaktieren
                </a>
              </Button>
            ) : (
              <p className="w-full self-center text-sm text-muted-foreground sm:w-auto sm:flex-1">
                Für diese Nummer ist kein WhatsApp-Link möglich.
              </p>
            )}
            <Button asChild variant="outline" size="lg" className="flex-1 px-0 sm:size-12 sm:flex-none">
              <a href={`tel:${application.phone}`} aria-label={`${name} anrufen: ${formatPhone(application.phone)}`}>
                <PhoneIcon className="size-5" aria-hidden="true" />
                <span className="sm:hidden">Anrufen</span>
              </a>
            </Button>
            <Button asChild variant="outline" size="lg" className="flex-1 px-0 sm:size-12 sm:flex-none">
              <a href={`mailto:${application.email}`} aria-label={`E-Mail an ${name}: ${application.email}`}>
                <MailIcon className="size-5" aria-hidden="true" />
                <span className="sm:hidden">E-Mail</span>
              </a>
            </Button>
          </div>
          {whatsAppLink && (
            <details className="mt-3 text-sm text-muted-foreground">
              <summary className="focus-ring w-fit cursor-pointer rounded-sm underline-offset-4 hover:underline">
                Vorbereitete Nachricht ansehen
              </summary>
              <p className="mt-2 rounded-xl rounded-tl-sm bg-moss-soft px-3.5 py-2.5 whitespace-pre-line text-foreground">
                {whatsAppMessage}
              </p>
              <p className="mt-2 max-w-prose">
                Gesendet wird erst, wenn Sie in WhatsApp auf Senden tippen. Der Kontakt wird protokolliert und eine
                neue Bewerbung auf „Kontaktiert“ gesetzt.
              </p>
            </details>
          )}
        </div>

        <Section
          title="KI-Zusammenfassung"
          action={
            // Negative margins: the button sits in the heading row without making it taller.
            <Button
              variant="ghost"
              size="sm"
              className="-my-1.5 -mr-2"
              onClick={onRescore}
              disabled={rescore.isPending}
            >
              {rescore.isPending ? (
                <Loader2Icon className="animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCwIcon aria-hidden="true" />
              )}
              Erneut bewerten
            </Button>
          }
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {scored && <RecommendationChip recommendation={application.ai_recommendation} />}
            <ScoringState application={application} />
          </div>

          {scored && application.ai_summary && (
            <p className="mt-3.5 max-w-prose text-[1.0625rem] leading-relaxed text-pretty">{application.ai_summary}</p>
          )}
          {application.scoring_status === 'pending' && (
            <p className="mt-3 max-w-prose text-sm text-muted-foreground">
              Die Bewerbung ist gespeichert. Die Bewertung folgt automatisch, sobald der Workflow läuft.
            </p>
          )}

          {scored && application.ai_strengths.length > 0 && (
            <div className="mt-5">
              <h4 className="mb-2 text-[0.8125rem] font-medium text-muted-foreground">Stärken</h4>
              <ul className="flex flex-wrap gap-2">
                {application.ai_strengths.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-1.5 rounded-2xl bg-moss-soft py-1.5 pr-3.5 pl-2.5 text-sm leading-snug"
                  >
                    <CheckIcon className="mt-0.5 size-4 shrink-0 text-moss" strokeWidth={2.5} aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {scored && application.ai_open_questions.length > 0 && (
            <div className="mt-5">
              <h4 className="mb-2 text-[0.8125rem] font-medium text-muted-foreground">Offene Fragen</h4>
              <ul className="flex flex-wrap gap-2">
                {application.ai_open_questions.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-1.5 rounded-2xl bg-honey-soft py-1.5 pr-3.5 pl-2.5 text-sm leading-snug"
                  >
                    <CircleHelpIcon className="mt-0.5 size-4 shrink-0 text-honey-ink" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-5 max-w-prose text-[0.8125rem] leading-snug text-muted-foreground">
            Die KI bewertet nur fachliche Kriterien der Stelle und sieht weder Namen noch Kontaktdaten. Sie gibt eine
            Empfehlung. Die Entscheidung treffen Sie.
          </p>
        </Section>

        <Section title="Verlauf">
          {messages.isPending ? <Skeleton className="h-24 w-full rounded-xl" /> : <Timeline events={events} />}
        </Section>

        <Section title="Angaben aus der Kurzbewerbung">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
            <Fact label="Telefon">
              <a
                href={`tel:${application.phone}`}
                className="tabular focus-ring rounded-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                {formatPhone(application.phone)}
              </a>
            </Fact>
            <Fact label="E-Mail">
              <a
                href={`mailto:${application.email}`}
                className="focus-ring rounded-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                {application.email}
              </a>
            </Fact>
            <Fact label="Berufsgruppe">
              {JOB_GROUP_LABELS[application.job_group as keyof typeof JOB_GROUP_LABELS] ?? application.job_group}
            </Fact>
            <Fact label="Berufserfahrung">
              {application.experience_years === 1 ? '1 Jahr' : `${application.experience_years} Jahre`}
            </Fact>
            <Fact label="Pflegeexamen">{application.has_nursing_exam ? 'Ja' : 'Nein'}</Fact>
            <Fact label="Führerschein">{application.has_drivers_license ? 'Ja' : 'Nein'}</Fact>
            <Fact label="Arbeitszeit">
              {EMPLOYMENT_TYPE_LABELS[application.employment_type as keyof typeof EMPLOYMENT_TYPE_LABELS] ??
                application.employment_type}
            </Fact>
            <Fact label="Frühester Start">{formatDate(application.earliest_start)}</Fact>
            <Fact label="Nachricht" wide>
              {application.message ? (
                <span className="whitespace-pre-line">{application.message}</span>
              ) : (
                <span className="text-muted-foreground">Keine Nachricht</span>
              )}
            </Fact>
            <Fact label="Einwilligung" wide>
              Erteilt am {formatDateTime(application.consent_given_at)} (Fassung {application.consent_version})
            </Fact>
          </dl>
        </Section>

        <Section title="Daten löschen">
          <p className="max-w-prose text-sm text-muted-foreground">
            Löscht die Bewerbung mit allen Angaben und dem Kontaktprotokoll endgültig. Ohne Ihr Zutun geschieht das
            automatisch sechs Monate nach Eingang.
          </p>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="mt-3.5">
                <Trash2Icon aria-hidden="true" />
                Bewerbung löschen
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Bewerbung von {name} löschen?</AlertDialogTitle>
                <AlertDialogDescription>
                  Alle Angaben und das Kontaktprotokoll werden endgültig gelöscht. Das lässt sich nicht rückgängig
                  machen.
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
      </div>
    </>
  )
}
