import { cn } from 'cn'
import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleIcon,
  CopyIcon,
  ExternalLinkIcon,
  LoaderCircleIcon,
  RefreshCwIcon,
  SendIcon,
  TriangleAlertIcon,
  Undo2Icon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  approvalChecks,
  approve,
  canApprove,
  chosenAds,
  dateText,
  withdraw,
  type Check,
  type LinkState,
} from '@/lib/campaign/approval'
import { anredeOf, buildLanding, creativeContent, creativeId, FORMATS } from '@/lib/campaign/content'
import { landingUrl } from '@/lib/campaign/links'
import { metaPayload } from '@/lib/campaign/meta'
import { ANGLE_LABELS } from '@/lib/campaign/patterns'
import { STATUS_TEXT, withTestApplication, type Kampagne } from '@/lib/campaign/record'
import { updateCampaign } from '@/lib/campaign/store'
import { ScaledCreative } from './creative'

const ICONS = {
  ok: <CircleCheckIcon className="size-5 text-moss" aria-hidden="true" />,
  warnung: <TriangleAlertIcon className="size-5 text-amber" aria-hidden="true" />,
  offen: <CircleIcon className="size-5 text-ink-muted" aria-hidden="true" />,
} as const

const STATE_LABEL = { ok: 'erfüllt', warnung: 'Hinweis', offen: 'offen' } as const

/** Calls the landing page once (HEAD), and again on request. */
function useLinkCheck(id: string): [LinkState, () => void] {
  const [state, setState] = useState<LinkState>('pruefe')
  const [round, setRound] = useState(0)
  useEffect(() => {
    let current = true
    fetch(landingUrl(id), { method: 'HEAD', cache: 'no-store' })
      .then((response) => current && setState(response.ok ? 'ok' : 'fehler'))
      .catch(() => current && setState('fehler'))
    return () => {
      current = false
    }
  }, [id, round])
  function again() {
    setState('pruefe')
    setRound((count) => count + 1)
  }
  return [state, again]
}

function CheckRow({ check, children }: { check: Check; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3 py-4">
      <span className="mt-0.5 shrink-0">{ICONS[check.state]}</span>
      <div className="min-w-0">
        <p className="font-bold">
          {check.label}
          <span className="sr-only">: {STATE_LABEL[check.state]}</span>
        </p>
        <p className="mt-0.5 max-w-prose text-[0.9375rem] leading-relaxed text-muted-foreground">{check.detail}</p>
        {children && <div className="mt-2.5 flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </li>
  )
}

export function ApprovalTab({ kampagne, von }: { kampagne: Kampagne; von: string }) {
  const [links, recheck] = useLinkCheck(kampagne.id)
  const checks = approvalChecks(kampagne, links)
  const ready = canApprove(checks)
  const open = checks.filter((check) => check.state === 'offen')
  const ads = chosenAds(kampagne)
  const { anrede } = anredeOf(kampagne.fakten)
  const approved = kampagne.status === 'pausiert_angelegt' && kampagne.freigabe

  function sendTest() {
    const page = buildLanding(kampagne.fakten, kampagne.zitate, kampagne.auswahl)
    const answers = Object.fromEntries((page?.fragen ?? []).map((question) => [question.id, question.optionen[0]]))
    updateCampaign(kampagne.id, (current) =>
      withTestApplication(
        current,
        {
          am: new Date().toISOString(),
          name: 'Test Agentur',
          telefon: '0151 00000000',
          email: 'test@example.org',
          antworten: answers,
        },
        von,
      ),
    )
  }

  const payload = metaPayload({
    kampagne,
    titel: buildLanding(kampagne.fakten, kampagne.zitate, kampagne.auswahl)?.hero.titel.text ?? kampagne.stelle,
    ort: kampagne.fakten.standort_ort?.werte[0] ?? null,
    landingUrl: new URL(landingUrl(kampagne.id), window.location.href).href,
    ads,
  })
  const json = JSON.stringify(payload, null, 2)

  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
      <section aria-labelledby="pruefliste">
        <h2 id="pruefliste" className="display text-[1.75rem]">
          Prüfliste
        </h2>
        <p className="mt-1.5 max-w-prose leading-relaxed text-muted-foreground">
          Code prüft, was er prüfen kann. Den Rest bestätigt ein Mensch.
        </p>
        <ul className="mt-2 divide-y divide-linen-300">
          {checks.map((check) => (
            <CheckRow key={check.id} check={check}>
              {check.id === 'links' && (
                <Button variant="outline" size="sm" onClick={recheck} disabled={links === 'pruefe'}>
                  {links === 'pruefe' ? (
                    <LoaderCircleIcon className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : (
                    <RefreshCwIcon aria-hidden="true" />
                  )}
                  Erneut prüfen
                </Button>
              )}
              {check.id === 'test' && !approved && (
                <>
                  <Button variant="outline" size="sm" asChild>
                    <a href={landingUrl(kampagne.id, '#bewerben')} target="_blank" rel="noreferrer">
                      <ExternalLinkIcon aria-hidden="true" />
                      Formular öffnen
                    </a>
                  </Button>
                  <Button variant="outline" size="sm" onClick={sendTest}>
                    <SendIcon aria-hidden="true" />
                    Testbewerbung senden
                  </Button>
                </>
              )}
              {check.manuell && (
                <label className="flex cursor-pointer items-center gap-2.5 text-[0.9375rem] font-semibold">
                  <Checkbox
                    checked={kampagne.pruefung.zitatFreigegeben}
                    disabled={Boolean(approved)}
                    onCheckedChange={(checked) =>
                      updateCampaign(kampagne.id, (current) => ({
                        ...current,
                        pruefung: { ...current.pruefung, zitatFreigegeben: checked === true },
                      }))
                    }
                  />
                  Kunde hat zugestimmt
                </label>
              )}
            </CheckRow>
          ))}
        </ul>
      </section>

      <div className="space-y-8 lg:sticky lg:top-6 lg:self-start">
        {approved ? (
          <section
            aria-labelledby="status"
            className="animate-in fade-in slide-in-from-bottom-3 rounded-2xl bg-petrol-950 p-6 text-chalk duration-400 motion-reduce:animate-none"
          >
            <p id="status" className="flex items-center gap-2.5 text-xl font-bold" role="status">
              <CircleCheckIcon className="size-6 text-honey" aria-hidden="true" />
              {STATUS_TEXT.pausiert_angelegt}
            </p>
            <p className="mt-2 leading-relaxed text-chalk-muted">
              Freigegeben von {kampagne.freigabe!.von} am {dateText(kampagne.freigabe!.am)}. Gespeichert im selben
              Datensatz wie die Kundendaten aus Schritt 3. Nichts wurde an Meta gesendet.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4 border-chalk/30 bg-transparent text-chalk hover:bg-white/10 hover:text-chalk"
              onClick={() => updateCampaign(kampagne.id, (current) => withdraw(current, von))}
            >
              <Undo2Icon aria-hidden="true" />
              Freigabe zurücknehmen (Demo)
            </Button>
          </section>
        ) : (
          <section aria-labelledby="auswahl" className="rounded-2xl border border-linen-300 bg-card p-5 sm:p-6">
            <h2 id="auswahl" className="text-lg font-bold">
              Das geht raus
            </h2>
            {ads.length === 0 ? (
              <p className="mt-2 text-muted-foreground">Noch kein Creative ausgewählt.</p>
            ) : (
              <ul className="mt-3 space-y-4">
                {ads.map(({ angle, copy }) => {
                  const content = creativeContent(kampagne.fakten, anrede, angle)
                  const formats = FORMATS.filter((format) =>
                    kampagne.auswahl.creatives.includes(creativeId(angle, format.id)),
                  )
                  return (
                    <li key={angle} className="flex gap-3">
                      <div className="flex shrink-0 items-end gap-1">
                        {content &&
                          formats.map((format) => (
                            <div key={format.id} className="overflow-hidden rounded-sm ring-1 ring-linen-300">
                              <ScaledCreative content={content} format={format} width={30} />
                            </div>
                          ))}
                      </div>
                      <div className="min-w-0 text-[0.9375rem] leading-snug">
                        <p className="font-bold">
                          {ANGLE_LABELS[angle]}: {copy.headline.text}
                        </p>
                        <p className="line-clamp-2 text-muted-foreground">{copy.primary.text}</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            <div className="mt-6 border-t border-linen-300 pt-5">
              <Button
                size="lg"
                className="w-full"
                disabled={!ready}
                aria-describedby={ready ? undefined : 'noch-offen'}
                onClick={() => {
                  updateCampaign(kampagne.id, (current) => approve(current, von))
                  // On a phone the result stands below the checklist: bring it into view.
                  requestAnimationFrame(() =>
                    document.getElementById('status')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
                  )
                }}
              >
                <CircleCheckIcon aria-hidden="true" />
                Freigeben
              </Button>
              <p id="noch-offen" className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                {ready ? (
                  'Legt die Kampagne pausiert an (Demo). Gestartet wird sie erst nach einem weiteren Klick in Meta.'
                ) : (
                  <>
                    <CircleAlertIcon className="mr-1 inline size-4 align-[-3px]" aria-hidden="true" />
                    Noch offen: {open.map((check) => check.label).join(', ')}.
                  </>
                )}
              </p>
            </div>
          </section>
        )}

        {approved && (
          <section aria-labelledby="payload">
            <div className="flex items-center justify-between gap-3">
              <h2 id="payload" className="text-lg font-bold">
                Das würde an die Meta Marketing API gehen
              </h2>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  navigator.clipboard.writeText(json).then(
                    () => toast.success('JSON kopiert'),
                    () => toast.error('Kopieren hat nicht geklappt'),
                  )
                }
              >
                <CopyIcon aria-hidden="true" />
                Kopieren
              </Button>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Kein echter Aufruf. Werte in &lt;…&gt; trägt das Team vor dem Start ein: Seite, Budget, Orts-ID, Bilder
              nach dem Upload. Alles steht auf „PAUSED“.
            </p>
            <pre
              tabIndex={0}
              aria-label="JSON für die Meta Marketing API"
              className="scrollbar-quiet focus-ring mt-3 max-h-[28rem] overflow-auto rounded-xl bg-petrol-950 p-4 font-mono text-xs leading-relaxed text-chalk"
            >
              {json}
            </pre>
          </section>
        )}

        <section aria-labelledby="verlauf">
          <h2 id="verlauf" className="text-lg font-bold">
            Verlauf
          </h2>
          <ol className="mt-2 space-y-2 text-[0.9375rem]">
            {[...kampagne.verlauf].reverse().map((entry, index) => (
              <li key={`${entry.am}-${index}`} className={cn('leading-snug', index > 0 && 'text-muted-foreground')}>
                <span className="font-semibold">{entry.was}</span>
                <span className="block text-sm text-muted-foreground">
                  {dateText(entry.am)}, {entry.von}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  )
}
