/**
 * "Quellen anzeigen": with the switch on, every text that comes from the
 * customer data is marked, and a tap shows the fields and the quotes it was
 * built from. Text that is not marked is part of the fixed template.
 */
import { XIcon } from 'lucide-react'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Text } from '@/lib/campaign/content'
import type { Fakten } from '@/lib/campaign/facts'

interface SourcesState {
  on: boolean
  show: (text: Text) => void
}

const SourcesContext = createContext<SourcesState>({ on: false, show: () => {} })

const DECISION_TEXT = {
  gewaehlt: 'Von Hand geklärt: Wert gewählt',
  eingetragen: 'Von Hand geklärt: Antwort des Kunden eingetragen',
  geprueft: 'Von Hand geprüft',
} as const

/** Marks a text from the customer data. Without the switch it is the plain text. */
export function Q({ t, children }: { t: Text; children?: ReactNode }) {
  const { on, show } = useContext(SourcesContext)
  if (!on) return <>{children ?? t.text}</>
  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        show(t)
      }}
      className="cursor-help rounded-[0.2em] bg-krone/10 text-left text-inherit underline decoration-krone decoration-dashed decoration-2 underline-offset-[0.18em] [font:inherit] [box-decoration-break:clone] hover:bg-krone/20"
      aria-label={`Quelle zeigen: ${t.text}`}
    >
      {children ?? t.text}
    </button>
  )
}

export function SourcesProvider({ on, fakten, children }: { on: boolean; fakten: Fakten; children: ReactNode }) {
  const [shown, setShown] = useState<Text | null>(null)

  useEffect(() => {
    if (!shown) return
    const close = (event: KeyboardEvent) => event.key === 'Escape' && setShown(null)
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [shown])

  return (
    <SourcesContext.Provider value={{ on, show: setShown }}>
      {children}
      {on && !shown && (
        <p className="pointer-events-none fixed inset-x-3 bottom-24 z-40 mx-auto w-fit rounded-full bg-moor px-3.5 py-1.5 text-center text-sm font-semibold text-morgen shadow-lg md:bottom-5">
          Quellen an: markiert ist, was aus den Kundendaten kommt
        </p>
      )}
      {on && shown && (
        <aside
          role="dialog"
          aria-label="Quelle"
          className="fixed inset-x-3 bottom-3 z-50 mx-auto max-h-[70svh] max-w-xl overflow-y-auto rounded-2xl bg-papier p-5 text-moor shadow-[0_24px_60px_-12px_rgb(22_54_44/0.45)] ring-1 ring-moor/10"
        >
          <div className="flex items-start justify-between gap-4">
            <p className="font-semibold">„{shown.text}“</p>
            <button
              type="button"
              onClick={() => setShown(null)}
              className="-m-1.5 shrink-0 rounded-full p-1.5 hover:bg-halm"
              aria-label="Schließen"
            >
              <XIcon className="size-5" aria-hidden="true" />
            </button>
          </div>
          {shown.muster && (
            <p className="mt-2 text-sm text-grau">
              Satzmuster „{shown.muster}“: der Wortlaut kommt aus der Vorlage, die Fakten aus diesen Feldern.
            </p>
          )}
          {shown.keys.length === 0 ? (
            <p className="mt-3 text-grau">Feste Frage des Formulars. Sie sagt nichts über die Stelle.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {shown.keys.map((key) => {
                const fact = fakten[key]
                if (!fact) return null
                return (
                  <li key={key} className="border-t border-moor/10 pt-3">
                    <p className="text-sm font-semibold text-grau">{fact.label}</p>
                    <p className="mt-0.5">{fact.werte.join(', ')}</p>
                    {fact.geklaert && (
                      <p className="mt-1.5 text-sm font-semibold text-wiese">{DECISION_TEXT[fact.geklaert.art]}</p>
                    )}
                    {fact.belege.length === 0 ? (
                      <p className="mt-1.5 text-sm text-grau">Ohne Zitat: der Wert kam als Antwort vom Kunden.</p>
                    ) : (
                      <ul className="mt-2 space-y-2">
                        {[...new Map(fact.belege.map((beleg) => [beleg.zitat, beleg])).values()].map((beleg) => (
                          <li key={beleg.zitat} className="rounded-lg bg-halm-hell px-3 py-2 text-[0.9375rem]">
                            <span className="mr-2 rounded bg-moor px-1.5 py-0.5 text-xs font-semibold text-morgen">
                              {beleg.quelle}
                            </span>
                            „{beleg.zitat}“
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </aside>
      )}
    </SourcesContext.Provider>
  )
}
