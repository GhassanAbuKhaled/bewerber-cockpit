import { cn } from 'cn'
import { Tabs } from 'radix-ui'
import { useEffect, useRef } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ApprovalTab } from '@/components/campaign/approval-tab'
import { CreativesTab } from '@/components/campaign/creatives-tab'
import { LandingTab } from '@/components/campaign/landing-tab'
import { PageLoading } from '@/components/page-loading'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth-context'
import { approvalChecks, dateText } from '@/lib/campaign/approval'
import { exampleCampaign } from '@/lib/campaign/example'
import { STATUS_TEXT } from '@/lib/campaign/record'
import { saveCampaign, useCampaign } from '@/lib/campaign/store'
import { useProfile } from '@/lib/queries'

const VIEWS = [
  { id: 'landingpage', label: 'Landingpage' },
  { id: 'creatives', label: 'Creatives' },
  { id: 'freigabe', label: 'Freigabe' },
] as const
type View = (typeof VIEWS)[number]['id']

function NoCampaign() {
  const navigate = useNavigate()
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="display text-4xl">Noch keine Kampagne</h1>
      <p className="leading-relaxed text-muted-foreground">
        Eine Kampagne entsteht unter „Onboarding“: Kundendaten auslesen, offene Punkte klären, dann „Landingpage &amp;
        Creatives erzeugen“. Ohne n8n geht es mit den Beispieldaten, so wie sie nach Schritt 3 bestätigt wären.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link to="/dashboard/onboarding">Zum Onboarding</Link>
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            const example = exampleCampaign()
            saveCampaign(example)
            navigate(`/dashboard/kampagne/${example.id}`, { state: { neu: true } })
          }}
        >
          Mit Beispieldaten öffnen
        </Button>
      </div>
    </div>
  )
}

/**
 * Steps 4 and 5 of the campaign process: the landing page and the ad
 * creatives built from the confirmed customer data, and the approval.
 * Everything reads and writes one campaign record (see lib/campaign/store).
 */
export function CampaignPage() {
  const { id } = useParams()
  const { session } = useAuth()
  const profile = useProfile(session?.user.id)
  const kampagne = useCampaign(id ?? null)
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const fresh = Boolean((location.state as { neu?: boolean } | null)?.neu)
  const view: View = VIEWS.some((entry) => entry.id === params.get('ansicht'))
    ? (params.get('ansicht') as View)
    : 'landingpage'

  const announced = useRef(false)
  useEffect(() => {
    // Once, on arrival from step 3.
    if (!fresh || !kampagne || announced.current) return
    announced.current = true
    toast.success('Landingpage und Creatives erzeugt', {
      description: 'Aus den bestätigten Kundendaten. Jetzt Texte wählen und freigeben.',
    })
  }, [fresh, kampagne])

  if (profile.isPending) return <PageLoading />
  if (profile.data?.role !== 'agentur') return <Navigate to="/dashboard" replace />
  if (!kampagne) return <NoCampaign />

  const von = session?.user.email ?? 'unbekannt'
  const locked = kampagne.status === 'pausiert_angelegt'
  // Without the network test: the count in the tab only shows what a person still has to do.
  const openCount = approvalChecks(kampagne, 'ok').filter((check) => check.state === 'offen').length
  const { bestaetigt } = kampagne.schritt3

  return (
    <div className="space-y-7">
      <header
        className={cn(
          'flex flex-col gap-x-6 gap-y-4 border-b-2 border-petrol-950 pb-5 lg:flex-row lg:items-start lg:justify-between',
          fresh && 'animate-in fade-in duration-300 motion-reduce:animate-none',
        )}
      >
        <div>
          <h1 className="display text-4xl sm:text-[2.75rem]">Landingpage &amp; Creatives</h1>
          <dl className="mt-4 flex flex-wrap gap-x-9 gap-y-2">
            <div>
              <dt className="text-sm text-muted-foreground">Kunde</dt>
              <dd className="font-semibold">{kampagne.kunde}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Stelle</dt>
              <dd className="font-semibold">{kampagne.stelle}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Kundendaten bestätigt</dt>
              <dd className="font-semibold">
                {dateText(bestaetigt.am)}, {bestaetigt.von}
              </dd>
            </div>
          </dl>
        </div>
        <p
          role="status"
          className={cn(
            'w-fit rounded-full px-5 py-2.5 text-lg font-bold transition-colors duration-300',
            locked ? 'bg-moss text-white' : 'bg-honey text-petrol-950',
          )}
        >
          {STATUS_TEXT[kampagne.status]}
        </p>
      </header>

      <Tabs.Root value={view} onValueChange={(value) => setParams({ ansicht: value }, { replace: true })}>
        <Tabs.List aria-label="Teile der Kampagne" className="flex flex-wrap gap-2">
          {VIEWS.map((entry) => (
            <Tabs.Trigger
              key={entry.id}
              value={entry.id}
              className={cn(
                'focus-ring flex cursor-pointer items-center gap-2 rounded-full border px-4.5 py-2 font-semibold transition-colors duration-150',
                'border-linen-300 bg-card hover:border-petrol-600',
                'data-[state=active]:border-petrol-950 data-[state=active]:bg-petrol-950 data-[state=active]:text-chalk',
              )}
            >
              {entry.label}
              {entry.id === 'freigabe' && !locked && openCount > 0 && (
                <span className="rounded-full bg-honey px-2 text-sm text-petrol-950">{openCount} offen</span>
              )}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {locked && view !== 'freigabe' && (
          <p className="mt-4 text-sm text-muted-foreground">
            Freigegeben: die Auswahl ist gesperrt. Unter „Freigabe“ lässt sie sich zurücknehmen.
          </p>
        )}

        <Tabs.Content value="landingpage" className="mt-7 focus-visible:outline-none">
          <LandingTab kampagne={kampagne} locked={locked} fresh={fresh} />
        </Tabs.Content>
        <Tabs.Content value="creatives" className="mt-7 focus-visible:outline-none">
          <CreativesTab kampagne={kampagne} locked={locked} fresh={fresh} />
        </Tabs.Content>
        <Tabs.Content value="freigabe" className="mt-7 focus-visible:outline-none">
          <ApprovalTab kampagne={kampagne} von={von} />
        </Tabs.Content>
      </Tabs.Root>
    </div>
  )
}
