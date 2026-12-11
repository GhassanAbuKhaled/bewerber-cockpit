/**
 * "Quellen anzeigen": with the switch on, every text that comes from the
 * customer data is marked, and a tap shows the fields and the quotes it was
 * built from. Text that is not marked is part of the fixed template.
 */
import { XIcon } from 'lucide-react'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Text } from '@/lib/campaign/content'
import type { Fakten } from '@/lib/campaign/facts'

interface SourcesState {
  on: boolean
  show: (text: Text, anchor: HTMLElement) => void
}

const SourcesContext = createContext<SourcesState>({ on: false, show: () => {} })

/** Where the card sits: in page coordinates, so it scrolls with the text it belongs to. */
interface Place {
  top: number
  left: number
  side: 'below' | 'above'
  arrow: number
}

const GAP = 12
const MARGIN = 12

function placeNextTo(anchor: HTMLElement, card: HTMLElement): Place {
  const target = anchor.getBoundingClientRect()
  const { width, height } = card.getBoundingClientRect()
  // The visible area without the scrollbars, so the card never makes the page wider.
  const { clientWidth, clientHeight } = document.documentElement
  const roomBelow = clientHeight - target.bottom - GAP - MARGIN
  const roomAbove = target.top - GAP - MARGIN
  const side = height <= roomBelow || roomBelow >= roomAbove ? 'below' : 'above'
  const top = side === 'below' ? target.bottom + GAP : target.top - GAP - height
  const left = Math.min(Math.max(target.left, MARGIN), clientWidth - width - MARGIN)
  // The arrow points at the start of the text, or at its middle when the text is short.
  const aim = target.left + Math.min(target.width / 2, 40)
  const arrow = Math.min(Math.max(aim - left, 20), width - 20)
  return { top: top + window.scrollY, left: left + window.scrollX, side, arrow }
}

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
        show(t, event.currentTarget)
      }}
      data-quelle=""
      className="cursor-help rounded-[0.2em] bg-krone/10 text-left text-inherit underline decoration-krone decoration-dashed decoration-2 underline-offset-[0.18em] [font:inherit] [box-decoration-break:clone] hover:bg-krone/20"
      aria-label={`Quelle zeigen: ${t.text}`}
    >
      {children ?? t.text}
    </button>
  )
}

export function SourcesProvider({ on, fakten, children }: { on: boolean; fakten: Fakten; children: ReactNode }) {
  const [opened, setOpened] = useState<{ text: Text; anchor: HTMLElement } | null>(null)
  const [measured, setMeasured] = useState<(Place & { anchor: HTMLElement }) | null>(null)
  const card = useRef<HTMLElement>(null)
  const shown = opened?.text
  const place = opened && measured?.anchor === opened.anchor ? measured : null

  // Switched off, the marks are gone: a card opened before must not come back with the switch.
  const [wasOn, setWasOn] = useState(on)
  if (on !== wasOn) {
    setWasOn(on)
    setOpened(null)
  }

  function close() {
    opened?.anchor.focus()
    setOpened(null)
  }

  // The same text again closes the card; another text moves it there.
  function show(text: Text, anchor: HTMLElement) {
    setOpened((current) => (current?.anchor === anchor ? null : { text, anchor }))
  }

  // The card is measured once it is laid out, and again when it or the window changes size.
  useEffect(() => {
    const element = card.current
    if (!opened || !element) return
    // A text that is no longer on the page (another variant chosen in the Cockpit) takes its card with it.
    const measure = () =>
      opened.anchor.isConnected
        ? setMeasured({ ...placeNextTo(opened.anchor, element), anchor: opened.anchor })
        : setOpened(null)
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [opened])

  useEffect(() => {
    if (!opened) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      opened.anchor.focus()
      setOpened(null)
    }
    // A tap outside the card closes it; a tap on another marked text is handled by that text.
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element
      if (card.current?.contains(target) || target.closest('[data-quelle]')) return
      setOpened(null)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [opened])

  return (
    <SourcesContext.Provider value={{ on, show }}>
      {children}
      {on && !shown && (
        <p className="pointer-events-none fixed inset-x-3 bottom-24 z-40 mx-auto w-fit rounded-full bg-moor px-3.5 py-1.5 text-center text-sm font-semibold text-morgen shadow-lg md:bottom-5">
          Quellen an: markiert ist, was aus den Kundendaten kommt
        </p>
      )}
      {on &&
        shown &&
        createPortal(
          <aside
            ref={card}
            key={shown.text}
            role="dialog"
            aria-label="Quelle"
            style={
              place
                ? ({
                    top: place.top,
                    left: place.left,
                    '--shift': place.side === 'below' ? '-6px' : '6px',
                  } as React.CSSProperties)
                : { top: 0, left: 0, visibility: 'hidden' }
            }
            className={`absolute z-50 w-[min(34rem,calc(100vw-1.5rem))] rounded-2xl bg-papier text-moor shadow-[0_24px_60px_-12px_rgb(22_54_44/0.45)] ring-1 ring-moor/10 ${place ? 'motion-safe:animate-[quelle-in_200ms_var(--ease-calm)]' : ''}`}
          >
            {place && (
              <span
                aria-hidden="true"
                style={{ left: place.arrow }}
                className={
                  place.side === 'below'
                    ? 'absolute -top-1.5 size-3 -translate-x-1/2 rotate-45 rounded-xs bg-papier shadow-[-1px_-1px_0_rgb(22_54_44/0.1)]'
                    : 'absolute -bottom-1.5 size-3 -translate-x-1/2 rotate-45 rounded-xs bg-papier shadow-[1px_1px_0_rgb(22_54_44/0.1)]'
                }
              />
            )}
            <div className="max-h-[min(70svh,32rem)] overflow-y-auto rounded-2xl p-5">
              <div className="flex items-start justify-between gap-4">
                <p className="font-semibold">„{shown.text}“</p>
                <button
                  type="button"
                  onClick={close}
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
            </div>
          </aside>,
          document.body,
        )}
    </SourcesContext.Provider>
  )
}
