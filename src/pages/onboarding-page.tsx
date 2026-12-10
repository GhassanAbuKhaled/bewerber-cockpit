import { Loader2Icon, RotateCcwIcon, SparklesIcon, TriangleAlertIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { CustomerDataReview } from '@/components/customer-data-review'
import { ErrorNote } from '@/components/empty-state'
import { PageLoading } from '@/components/page-loading'
import { RunLog } from '@/components/run-log'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/lib/auth-context'
import { createCampaign } from '@/lib/campaign/record'
import { saveCampaign } from '@/lib/campaign/store'
import type { Decisions } from '@/lib/customer-data'
import { EXAMPLE_FRAGEBOGEN, EXAMPLE_TRANSKRIPT } from '@/lib/onboarding-example'
import { FunctionCallError, useExtractCustomerData, useProfile } from '@/lib/queries'

/** Both text fields: the same height, tied to the window, so the button below stays in view. */
const TEXT_FIELD =
  'scrollbar-quiet field-sizing-fixed h-[calc(100dvh-29rem)] min-h-56 resize-none border-linen-300 leading-relaxed md:text-[0.9375rem]'

/**
 * Onboarding of a new customer, step 3 of the campaign process: the filled-in
 * questionnaire and the transcript of the onboarding call become checked
 * customer data. The n8n workflow "Kundendaten auslesen" does the reading and
 * the checking; this page shows the result, and a person clears what is open.
 * Agency staff only; the Edge Function enforces that as well.
 */
export function OnboardingPage() {
  const { session } = useAuth()
  const profile = useProfile(session?.user.id)
  const isAgency = profile.data?.role === 'agentur'

  const [fragebogen, setFragebogen] = useState(EXAMPLE_FRAGEBOGEN)
  const [transkript, setTranskript] = useState(EXAMPLE_TRANSKRIPT)
  /** The form is open until a run has succeeded, and again when the texts are changed. */
  const [editing, setEditing] = useState(true)
  const extract = useExtractCustomerData()
  const navigate = useNavigate()

  if (profile.isPending) return <PageLoading />
  if (!isAgency) return <Navigate to="/dashboard" replace />

  function start(event: FormEvent) {
    event.preventDefault()
    extract.mutate(
      { fragebogen, transkript },
      {
        onSuccess: () => {
          setEditing(false)
          // The result starts with its open points: show it from the top.
          window.scrollTo({ top: 0 })
        },
      },
    )
  }

  /** Step 3 is confirmed: one campaign record holds the data, the decisions and who confirmed them. */
  function confirm(decisions: Decisions) {
    if (!extract.data) return
    const campaign = createCampaign(extract.data, decisions, session?.user.email ?? 'unbekannt')
    saveCampaign(campaign)
    navigate(`/dashboard/kampagne/${campaign.id}`, { state: { neu: true } })
  }

  const manualReview = extract.error instanceof FunctionCallError && extract.error.body?.error === 'manual_review'
  const result = !editing && extract.data ? extract.data : null

  if (result) {
    return (
      // A new run starts with no decisions.
      <CustomerDataReview
        key={extract.submittedAt}
        data={result}
        onConfirm={confirm}
        action={
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <RotateCcwIcon aria-hidden="true" />
            Texte ändern und neu auslesen
          </Button>
        }
      />
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-4xl">Onboarding</h1>
        <p className="mt-2 max-w-2xl leading-relaxed text-muted-foreground">
          Aus Fragebogen und Onboarding-Gespräch werden geprüfte Kundendaten für Landingpage und Anzeigen. Beide Texte
          sind ein erfundenes Beispiel und schon ausgefüllt. Sie können sie ändern.
        </p>
      </div>

      <form onSubmit={start} className="rounded-2xl border border-linen-300 bg-card p-5 sm:p-6">
        <div className="grid gap-5 lg:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block font-semibold">Fragebogen</span>
            <Textarea
              value={fragebogen}
              onChange={(event) => setFragebogen(event.target.value)}
              disabled={extract.isPending}
              required
              spellCheck={false}
              className={TEXT_FIELD}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block font-semibold">Transkript des Onboarding-Gesprächs</span>
            <Textarea
              value={transkript}
              onChange={(event) => setTranskript(event.target.value)}
              disabled={extract.isPending}
              required
              spellCheck={false}
              className={TEXT_FIELD}
            />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button type="submit" size="lg" disabled={extract.isPending}>
            {extract.isPending ? (
              <Loader2Icon className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <SparklesIcon aria-hidden="true" />
            )}
            {extract.isPending ? 'Wird ausgelesen' : 'Kundendaten auslesen'}
          </Button>
          {extract.isPending ? (
            <RunLog />
          ) : (
            <p className="text-sm text-muted-foreground">Dauert etwa 15 Sekunden. Jeder Lauf ist eine KI-Anfrage.</p>
          )}
        </div>
        {extract.isError && (
          <div className="mt-5">
            {manualReview ? (
              <div role="alert" className="rounded-xl border border-rust/30 bg-rust-soft p-4">
                <p className="flex items-center gap-2 font-bold text-rust">
                  <TriangleAlertIcon className="size-4.5 shrink-0" aria-hidden="true" />
                  {extract.error.message}
                </p>
                <p className="mt-1.5 max-w-prose text-rust">
                  Die KI hat zweimal keine brauchbare Antwort geliefert. Der Workflow hat nichts geraten und nichts
                  weitergegeben. Der Lauf steht rot in n8n unter „Executions“.
                </p>
              </div>
            ) : (
              <ErrorNote>{extract.error.message}</ErrorNote>
            )}
          </div>
        )}
      </form>
    </div>
  )
}
