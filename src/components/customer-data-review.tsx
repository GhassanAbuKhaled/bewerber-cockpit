import type { CustomerData, Entry, Source } from '@shared/customer-data.ts'
import { SOURCES } from '@shared/customer-data.ts'
import { cn } from 'cn'
import { CheckIcon, CopyIcon, LockIcon, Undo2Icon, WandSparklesIcon } from 'lucide-react'
import { Tabs } from 'radix-ui'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { FieldBand } from '@/components/field-band'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BAR_TONE } from '@/lib/status-tone'
import {
  buildPreview,
  customerMessage,
  joinedValue,
  locateQuotes,
  reviewOf,
  splitByPassages,
  splitOpen,
  STATUS_LABELS,
  type Decision,
  type Decisions,
  type DisplayStatus,
  type FieldView,
  type Passage,
} from '@/lib/customer-data'

/**
 * The chip of each status, in the tints of the status chips on the page "Bewerbungen". The thin ring
 * keeps a chip visible on a row that is itself tinted yellow, as an open row is.
 */
const STATUS_CHIP: Record<DisplayStatus, string> = {
  belegt: 'bg-moss-soft text-moss ring-moss/20',
  geklaert: 'bg-petrol-50 text-petrol-800 ring-petrol-700/20',
  widerspruch: 'bg-honey-200/70 text-honey-ink ring-honey/60',
  fehlt: 'bg-honey-200/70 text-honey-ink ring-honey/60',
  zitat_fehlt: 'bg-rust-soft text-rust ring-rust/25',
  leer: 'bg-linen-200 text-muted-foreground ring-linen-300',
}

/** The dot has the colour of the field's bar in the band above; an empty ring where something is missing. */
const STATUS_DOT: Record<DisplayStatus, string> = {
  ...BAR_TONE,
  fehlt: 'border-[1.5px] border-honey-ink',
  leer: 'border-[1.5px] border-ink-muted/50',
}

function StatusLabel({ status }: { status: DisplayStatus }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[0.8125rem] font-medium whitespace-nowrap ring-1 ring-inset',
        STATUS_CHIP[status],
      )}
    >
      <span className={cn('size-2 shrink-0 rounded-full', STATUS_DOT[status])} aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  )
}

function SourceChip({ source }: { source: Source }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-md px-2 text-[0.8125rem] font-semibold whitespace-nowrap',
        source === 'Fragebogen' ? 'bg-linen-300 text-ink' : 'bg-petrol-200 text-petrol-900',
      )}
    >
      {source}
    </span>
  )
}

/** A part of the template text; what is still open stands out. */
function TemplateText({ text }: { text: string }) {
  return splitOpen(text).map((part, index) =>
    part.open ? (
      <mark key={index} className="rounded-md bg-honey px-1.5 font-bold text-petrol-950">
        {part.text}
      </mark>
    ) : (
      <span key={index}>{part.text}</span>
    ),
  )
}

function SectionHeading({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="mb-4">
      <h2 className="display text-[1.75rem]">{children}</h2>
      {note && <p className="mt-1.5 max-w-prose leading-relaxed text-muted-foreground">{note}</p>}
    </div>
  )
}

interface ReviewProps {
  data: CustomerData
  /** Shown under the status in the header, e.g. the way back to the two texts. */
  action?: ReactNode
  /**
   * Step 4 starts here: the person confirms the data with the decisions made
   * on this page. The button stays off until every open point is cleared.
   */
  onConfirm?: (decisions: Decisions) => void
}

/**
 * "Kundendaten zur Prüfung": what the workflow read from questionnaire and
 * call, with the open points first. A person clears each open point here;
 * the decisions live in this page only, nothing is stored.
 */
export function CustomerDataReview({ data, action, onConfirm }: ReviewProps) {
  const [decisions, setDecisions] = useState<Decisions>({})
  const [activePassage, setActivePassage] = useState<string | null>(null)
  /** The open tab of the table; until a person picks one, the first group. */
  const [tab, setTab] = useState<string | null>(null)
  /** The row a bar was clicked for. A new object per click, so a second click on the same bar counts again. */
  const [jump, setJump] = useState<{ key: string } | null>(null)
  /** The field the table shows after a click on a bar or the legend; its bar carries the marker. */
  const [shownKey, setShownKey] = useState<string | null>(null)
  /** Which field a legend item showed last, so the next click on it goes one further. */
  const [legendStep, setLegendStep] = useState<{ status: DisplayStatus; index: number } | null>(null)
  const sourcesRef = useRef<HTMLElement>(null)
  const sourceTabsRef = useRef<HTMLDivElement>(null)
  /** The open tab of the original texts. */
  const [sourceTab, setSourceTab] = useState<Source>(SOURCES[0])
  /** The passage a quote was clicked for. A new object per click, so a second click counts again. */
  const [passageJump, setPassageJump] = useState<{ id: string } | null>(null)

  const review = useMemo(() => reviewOf(data, decisions), [data, decisions])
  const proof = useMemo(() => locateQuotes(data), [data])
  const preview = useMemo(() => buildPreview(review.fields), [review.fields])

  function decide(key: string, decision: Decision) {
    setDecisions((current) => ({ ...current, [key]: decision }))
  }

  function undo(key: string) {
    setDecisions((current) => Object.fromEntries(Object.entries(current).filter(([field]) => field !== key)))
  }

  /** A bar at the top was clicked: open its tab, then bring its row into view and light it up for a moment. */
  function showField(field: FieldView) {
    setTab(field.gruppe)
    setJump({ key: field.key })
    setShownKey(field.key)
  }

  /** A legend item was clicked: the first field with that status, and on each further click the next one. */
  function showNextOfStatus(status: DisplayStatus) {
    const matching = review.fields.filter((field) => field.anzeigeStatus === status)
    if (matching.length === 0) return
    const index = legendStep?.status === status ? (legendStep.index + 1) % matching.length : 0
    setLegendStep({ status, index })
    showField(matching[index])
  }

  useEffect(() => {
    if (!jump) return
    // A newly opened tab renders its rows one step after the tab itself: look for the row a frame later.
    const frame = window.requestAnimationFrame(() => {
      const row = document.getElementById(`angabe-${jump.key}`)
      if (!row) return
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      row.scrollIntoView({ block: 'center', behavior })
      // For screen readers: they land where the eye lands.
      row.focus({ preventScroll: true })
    })
    const timer = window.setTimeout(() => setJump(null), 1800)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [jump])

  /** Shows the place of a quote in the original text: its tab first, then the passage, in gold. */
  function showPassage(passage: Passage, source: Source) {
    setSourceTab(source)
    setActivePassage(passage.id)
    setPassageJump({ id: passage.id })
  }

  useEffect(() => {
    if (!passageJump) return
    // A newly opened tab renders its text one step after the tab itself: look for the passage a frame later.
    const frame = window.requestAnimationFrame(() => {
      const mark = document.getElementById(passageJump.id)
      const panel = sourcesRef.current
      if (!mark || !panel) return
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      if (panel.scrollHeight > panel.clientHeight + 1) {
        // Beside the data: only the panel scrolls, the page stays where the reader is. The passage goes
        // to the middle of what is visible of the text: under the tabs, and above the bottom of the
        // window, which the panel runs past near the top of the page.
        const box = panel.getBoundingClientRect()
        const place = mark.getBoundingClientRect()
        const top = sourceTabsRef.current?.getBoundingClientRect().bottom ?? box.top
        const middle = (top + Math.min(box.bottom, window.innerHeight)) / 2
        const target = Math.min(
          Math.max(panel.scrollTop + (place.top + place.bottom) / 2 - middle, 0),
          panel.scrollHeight - panel.clientHeight,
        )
        panel.scrollTo({ top: target, behavior })
        // A short text cannot scroll that far, and near the top of the page the panel still runs past
        // the bottom of the window: then the page scrolls the rest, until the passage is in view.
        const moved = target - panel.scrollTop
        if (place.bottom - moved > window.innerHeight - 24) {
          window.scrollBy({ top: (place.top + place.bottom) / 2 - moved - window.innerHeight / 2, behavior })
        }
      } else {
        // Below the data (narrow screen): the page scrolls to the place.
        mark.scrollIntoView({ block: 'center', behavior })
      }
    })
    return () => window.cancelAnimationFrame(frame)
  }, [passageJump])

  /** A tab of the original texts was picked: its text starts right under the tabs. */
  function pickSource(source: Source) {
    setSourceTab(source)
    const panel = sourcesRef.current
    const tabs = sourceTabsRef.current
    if (panel && tabs && panel.scrollTop > tabs.offsetTop) panel.scrollTop = tabs.offsetTop
  }

  /** A quote that was found is a button that shows its place in the original text. */
  function Quote({ entry }: { entry: Entry }) {
    const passage = proof.passageOf(entry)
    const text = `„${entry.zitat}“`
    const style = 'font-display text-[0.9375rem] italic text-ink-muted'
    if (!passage) {
      return (
        <span className="block">
          <span className={style}>{text}</span>
          {!entry.zitat_gefunden && (
            <span className="mt-1 block text-sm font-semibold text-rust">Steht so nicht im {entry.quelle}.</span>
          )}
        </span>
      )
    }
    return (
      <button
        type="button"
        onClick={() => showPassage(passage, entry.quelle)}
        aria-label={`Zitat im ${entry.quelle} zeigen: ${entry.zitat}`}
        className={cn(
          style,
          'focus-ring cursor-pointer rounded-sm text-left underline decoration-dotted underline-offset-4 hover:text-petrol-700 hover:decoration-solid',
        )}
      >
        {text}
      </button>
    )
  }

  const safeValue = (key: string) => {
    const field = review.fields.find((candidate) => candidate.key === key)
    if (!field || field.offen || (field.angaben.length === 0 && !field.entscheidung)) return null
    return field.entscheidung?.wert ?? field.angaben[0].anzeige
  }
  const customer = [
    { label: 'Einrichtung', value: safeValue('einrichtung_name') },
    { label: 'Stelle', value: safeValue('stelle_titel') },
    { label: 'Ort', value: safeValue('standort_ort') },
  ].filter((item) => item.value !== null)

  const groups = [...new Set(review.fields.map((field) => field.gruppe))]
  const message = customerMessage(review.questions)
  const initials =
    preview.absender.startsWith('[') || preview.absender === ''
      ? '?'
      : preview.absender
          .split(/\s+/)
          .slice(0, 2)
          .map((word) => word.charAt(0).toUpperCase())
          .join('')

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message)
      toast.success('Rückfrage kopiert')
    } catch {
      toast.error('Kopieren hat nicht geklappt. Bitte den Text markieren und kopieren.')
    }
  }

  return (
    <div className="space-y-7">
      <header className="flex flex-col gap-x-6 gap-y-5 border-b-2 border-petrol-950 pb-5 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="display text-4xl sm:text-[2.75rem]">Kundendaten zur Prüfung</h1>
          {customer.length > 0 && (
            <dl className="mt-4 flex flex-wrap gap-x-9 gap-y-2">
              {customer.map((item) => (
                <div key={item.label}>
                  <dt className="text-sm text-muted-foreground">{item.label}</dt>
                  <dd className="font-semibold">{item.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {/* Under the title the status and the action stand in one row; beside it (lg) one above the other. */}
        <div className="flex flex-wrap items-center gap-3 lg:shrink-0 lg:flex-col lg:items-end">
          <p
            role="status"
            className={cn(
              'rounded-full px-5 py-2.5 text-lg font-bold transition-colors duration-300',
              review.ready ? 'bg-moss text-white' : 'bg-honey text-petrol-950',
            )}
          >
            {review.ready
              ? 'Bereit für Landingpage und Anzeigen'
              : `${review.openCount} ${review.openCount === 1 ? 'Punkt' : 'Punkte'} offen`}
          </p>
          {onConfirm && (
            <div className="flex flex-col gap-1.5 lg:items-end">
              <Button
                size="lg"
                disabled={!review.ready}
                aria-describedby={review.ready ? undefined : 'confirm-hint'}
                onClick={() => onConfirm(decisions)}
              >
                <WandSparklesIcon aria-hidden="true" />
                Landingpage &amp; Creatives erzeugen
              </Button>
              {!review.ready && (
                <p id="confirm-hint" className="text-sm text-muted-foreground">
                  Erst alle offenen Punkte klären.
                </p>
              )}
            </div>
          )}
          {action}
        </div>
      </header>

      <div>
        <p className="max-w-prose leading-relaxed text-muted-foreground">
          Ausgelesen aus dem Fragebogen und dem Onboarding-Gespräch. Jedes Zitat wurde im Originaltext gesucht:{' '}
          {review.quotes.found} von {review.quotes.total} gefunden.
        </p>
        <FieldBand fields={review.fields} shownKey={shownKey} onSelect={showField} />
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[0.9375rem]">
          {review.counts.map((entry) => (
            <li key={entry.status}>
              <button
                type="button"
                onClick={() => showNextOfStatus(entry.status)}
                aria-label={`${entry.count} × ${STATUS_LABELS[entry.status]}. ${entry.count === 1 ? 'Das Feld' : 'Das nächste Feld'} in der Tabelle zeigen`}
                className="focus-ring flex cursor-pointer items-center gap-2 rounded-sm hover:underline hover:underline-offset-4"
              >
                <span className={cn('size-3.5 rounded-[3px]', BAR_TONE[entry.status])} aria-hidden="true" />
                {entry.count} × {STATUS_LABELS[entry.status]}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_32rem]">
        <div className="min-w-0 space-y-12">
          <section aria-labelledby="offene-punkte">
            <h2 id="offene-punkte" className="display mb-4 text-[1.75rem]">
              Offene Punkte
            </h2>
            {review.cards.length === 0 ? (
              <p className="rounded-xl bg-moss-soft px-5 py-4 font-semibold text-moss">
                Keine offenen Punkte. Alle Angaben sind belegt.
              </p>
            ) : (
              <div className="space-y-3.5">
                {review.cards.map((field) => (
                  <OpenPointCard
                    key={field.key}
                    field={field}
                    question={data.offene_punkte.find((point) => point.feld === field.label)?.frage}
                    onDecide={(decision) => decide(field.key, decision)}
                    onUndo={() => undo(field.key)}
                    renderQuote={(entry) => <Quote entry={entry} />}
                  />
                ))}

                {review.questions.length > 0 && (
                  <details className="pt-1">
                    <summary className="focus-ring w-fit cursor-pointer rounded-sm px-1 font-semibold text-petrol-700 hover:underline hover:underline-offset-4">
                      Rückfrage an den Kunden als fertigen Text zeigen
                    </summary>
                    <div className="mt-3 rounded-2xl bg-linen-200 px-5 py-5 sm:px-6">
                      <p className="max-w-prose leading-relaxed whitespace-pre-wrap">{message}</p>
                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <Button variant="outline" size="sm" onClick={copyMessage}>
                          <CopyIcon aria-hidden="true" />
                          Text kopieren
                        </Button>
                        <p className="text-sm text-muted-foreground">
                          Feste Vorlage, ohne KI. Das Cockpit verschickt nichts.
                        </p>
                      </div>
                    </div>
                  </details>
                )}
              </div>
            )}
          </section>

          <section aria-labelledby="intern">
            <h2 id="intern" className="display mb-4 text-[1.75rem]">
              Intern: nicht veröffentlichen
            </h2>
            {review.intern.length === 0 ? (
              <p className="text-muted-foreground">Nichts Vertrauliches gefunden.</p>
            ) : (
              // Dark edge: confidential, like the dark mark of the same sentence in the original text.
              <div className="rounded-2xl border border-l-[7px] border-linen-300 border-l-petrol-950 bg-card px-5 py-5 sm:px-6">
                <p className="flex items-start gap-2 text-muted-foreground">
                  <LockIcon className="mt-1 size-4 shrink-0" aria-hidden="true" />
                  Vertraulich gesagt. Diese Angaben gehen in keine Landingpage und in keine Anzeige.
                </p>
                <ul className="mt-4 space-y-4">
                  {review.intern.map((entry, index) => (
                    <li key={index}>
                      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="text-xl font-semibold">{entry.anzeige}</span>
                        <SourceChip source={entry.quelle} />
                      </p>
                      <div className="mt-1">
                        <Quote entry={entry} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section aria-labelledby="daraus-entsteht">
            <SectionHeading note="Eine feste Textvorlage setzt die Werte von oben ein, ohne KI. Was markiert ist, bleibt offen, bis es geklärt ist.">
              <span id="daraus-entsteht">Daraus entsteht</span>
            </SectionHeading>
            <div className="grid gap-5 md:grid-cols-[1.1fr_1fr]">
              <div className="flex flex-col">
                <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Überschrift der Landingpage</h3>
                <div className="flex flex-1 items-center rounded-2xl bg-petrol-700 px-7 py-9 text-white">
                  <p className="display text-[2rem] leading-[1.2]">
                    <TemplateText text={preview.ueberschrift} />
                  </p>
                </div>
              </div>
              <div className="flex flex-col">
                <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Anzeigentext</h3>
                <div className="flex-1 overflow-hidden rounded-2xl border border-linen-300 bg-card">
                  <div className="flex items-center gap-3 px-5 pt-4 pb-2.5">
                    <span
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-petrol-700 font-bold text-white"
                      aria-hidden="true"
                    >
                      {initials}
                    </span>
                    <div>
                      <p className="leading-tight font-bold">
                        <TemplateText text={preview.absender} />
                      </p>
                      <p className="text-sm text-muted-foreground">Anzeige</p>
                    </div>
                  </div>
                  <p className="px-5 pb-4 leading-relaxed">
                    <TemplateText text={preview.anzeigentext} />
                  </p>
                  <p className="flex h-24 items-center justify-center bg-[repeating-linear-gradient(135deg,var(--linen-200)_0_10px,var(--linen)_10px_20px)] text-sm text-muted-foreground">
                    Platz für das Bild
                  </p>
                  <div className="flex items-center justify-between gap-3 px-5 py-3">
                    <p className="text-[0.9375rem] text-muted-foreground">
                      <TemplateText text={preview.ort} />
                    </p>
                    <span className="rounded-lg bg-petrol-700 px-4 py-2 text-sm font-bold whitespace-nowrap text-white">
                      Jetzt bewerben
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              Das ist keine fertige Anzeige. Der Block zeigt nur, wohin die Daten fließen.
            </p>
          </section>

          <section aria-labelledby="alle-angaben">
            <SectionHeading note="Jede Angabe mit Quelle und Zitat. Ein Klick auf ein Zitat zeigt die Stelle im Originaltext.">
              <span id="alle-angaben">Alle Angaben mit Beleg</span>
            </SectionHeading>
            <Tabs.Root
              value={tab ?? groups[0]}
              onValueChange={(value) => {
                setTab(value)
                setShownKey(null)
              }}
            >
              {/* Folder tabs: under each name one bar per field, in the colours of the bar at the top. */}
              <Tabs.List
                aria-labelledby="alle-angaben"
                className="scrollbar-none flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_var(--linen-300)]"
              >
                {groups.map((group) => {
                  const fields = review.fields.filter((field) => field.gruppe === group)
                  const open = fields.filter((field) => field.offen).length
                  return (
                    <Tabs.Trigger
                      key={group}
                      value={group}
                      onClick={(event) => event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })}
                      className={cn(
                        'focus-ring relative min-w-max flex-1 cursor-pointer rounded-t-xl border border-b-0 border-linen-300 px-3 pt-3 pb-3.5 text-left text-[0.9375rem] transition-colors',
                        'bg-linen-200 text-ink-muted shadow-[inset_0_-1px_0_var(--linen-300)] hover:bg-linen hover:text-ink',
                        'data-[state=active]:bg-card data-[state=active]:text-petrol-950 data-[state=active]:shadow-[inset_0_3px_0_var(--petrol-950)]',
                      )}
                    >
                      <span className="block font-semibold">{group}</span>
                      <span className="mt-2 flex gap-1" aria-hidden="true">
                        {fields.map((field) => (
                          <span
                            key={field.key}
                            className={cn(
                              'h-1.5 w-4 rounded-xs transition-colors duration-300',
                              BAR_TONE[field.anzeigeStatus],
                            )}
                          />
                        ))}
                      </span>
                      {open > 0 && <span className="sr-only">, {open === 1 ? '1 Punkt' : `${open} Punkte`} offen</span>}
                    </Tabs.Trigger>
                  )
                })}
              </Tabs.List>
              {groups.map((group) => (
                <Tabs.Content
                  key={group}
                  value={group}
                  className="focus-ring overflow-x-auto rounded-b-2xl border border-t-0 border-linen-300 bg-card px-4 pb-2 sm:px-5"
                >
                  <table className="w-full min-w-[40rem] border-collapse text-[0.9375rem] leading-snug">
                    <thead>
                      <tr className="border-b-2 border-petrol-950 text-left text-sm text-muted-foreground">
                        <th scope="col" className="w-[17%] px-2 py-3 font-semibold">
                          Feld
                        </th>
                        <th scope="col" className="px-2 py-3 font-semibold">
                          Angabe, Quelle und Zitat
                        </th>
                        <th scope="col" className="w-[10.5rem] px-2 py-3 font-semibold">
                          Status
                        </th>
                        <th scope="col" className="w-[23%] px-2 py-3 font-semibold">
                          Wird verwendet für
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {review.fields
                        .filter((field) => field.gruppe === group)
                        .map((field) => (
                          <tr
                            key={field.key}
                            id={`angabe-${field.key}`}
                            tabIndex={-1}
                            className={cn(
                              'border-b border-linen-300 align-top outline-none last:border-b-0',
                              'transition-colors duration-700',
                              jump?.key === field.key ? 'bg-petrol-200' : field.offen && 'bg-honey-soft',
                            )}
                          >
                            <th
                              scope="row"
                              className={cn(
                                'px-2 py-3 text-left font-semibold',
                                field.offen && 'shadow-[inset_5px_0_0_var(--amber)]',
                              )}
                            >
                              {field.name}
                            </th>
                            <td className="px-2 py-3">
                              {field.entscheidung && (
                                <p className="mb-2 font-semibold text-petrol-700">Gilt: {field.entscheidung.wert}</p>
                              )}
                              {field.angaben.length === 0 ? (
                                <p className="text-muted-foreground">
                                  {field.status === 'fehlt'
                                    ? 'Dazu steht nichts im Fragebogen und nichts im Gespräch.'
                                    : 'Dazu wurde nichts gesagt.'}
                                </p>
                              ) : (
                                <ul className="space-y-2.5">
                                  {field.angaben.map((entry, index) => (
                                    <li key={index}>
                                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                        <span>{entry.anzeige}</span>
                                        <SourceChip source={entry.quelle} />
                                      </p>
                                      <div className="mt-0.5">
                                        <Quote entry={entry} />
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </td>
                            <td className="px-2 py-3 whitespace-nowrap">
                              <StatusLabel status={field.anzeigeStatus} />
                            </td>
                            <td className="px-2 py-3 text-sm text-ink-muted">{field.verwendung}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </Tabs.Content>
              ))}
            </Tabs.Root>
          </section>
        </div>

        <aside
          ref={sourcesRef}
          aria-label="Die Originaltexte"
          className="scrollbar-quiet rounded-2xl border border-linen-300 bg-card lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100dvh-5.5rem)] lg:overflow-y-auto"
        >
          <div className="border-b border-linen-300 px-5 py-4">
            <h2 className="display text-2xl">Die Originaltexte</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Markiert ist jede Stelle, auf die sich eine Angabe stützt. Dunkel markiert ist, was vertraulich gesagt
              wurde.
            </p>
          </div>
          <Tabs.Root value={sourceTab} onValueChange={(value) => pickSource(value as Source)}>
            {/* Beside the data the tabs stay at the top of the panel while the text scrolls under them. */}
            <Tabs.List
              ref={sourceTabsRef}
              aria-label="Originaltext"
              className="z-10 flex gap-6 border-b border-linen-300 bg-card px-5 lg:sticky lg:top-0"
            >
              {SOURCES.map((source) => (
                <Tabs.Trigger
                  key={source}
                  value={source}
                  className={cn(
                    'focus-ring -mb-px flex cursor-pointer items-center gap-2 border-b-[3px] border-transparent pt-3.5 pb-3 text-[0.9375rem] font-semibold text-ink-muted transition-colors hover:text-ink',
                    'data-[state=active]:border-petrol-950 data-[state=active]:text-petrol-950',
                  )}
                >
                  {source}
                  <span className="tabular rounded-full bg-linen-200 px-1.5 py-px text-xs font-medium text-muted-foreground">
                    {proof.passages[source].length}
                    <span className="sr-only"> markierte Stellen</span>
                  </span>
                </Tabs.Trigger>
              ))}
            </Tabs.List>
            {SOURCES.map((source) => (
              <Tabs.Content key={source} value={source} className="focus-ring px-5 py-4">
                <p className="text-[0.9375rem] leading-[1.7] whitespace-pre-wrap">
                  {splitByPassages(data.quellen[source], proof.passages[source]).map((part, index) =>
                    part.passage ? (
                      <mark
                        key={index}
                        id={part.passage.id}
                        className={cn(
                          'rounded-[3px] box-decoration-clone px-0.5 py-px transition-[background-color,box-shadow] duration-500',
                          // At rest a passage is only a place, so it stays quiet.
                          part.passage.vertraulich ? 'bg-petrol-950 text-chalk' : 'bg-petrol-100 text-inherit',
                          // The passage of the quote just clicked turns gold; a confidential one keeps its
                          // dark fill and gets a gold ring, so it still reads as confidential.
                          activePassage === part.passage.id &&
                            (part.passage.vertraulich
                              ? 'shadow-[0_0_0_1px_var(--card),0_0_0_4px_var(--honey)]'
                              : 'bg-honey text-petrol-950 shadow-[0_0_0_2px_var(--honey)]'),
                        )}
                      >
                        {part.text}
                      </mark>
                    ) : (
                      <span key={index}>{part.text}</span>
                    ),
                  )}
                </p>
              </Tabs.Content>
            ))}
          </Tabs.Root>
        </aside>
      </div>

      <p className="text-sm text-muted-foreground">
        Im Prototyp wird nichts gespeichert: Die Entscheidungen gelten nur in diesem Fenster. n8n behält den Lauf in
        seiner Liste der Ausführungen.
      </p>
    </div>
  )
}

interface OpenPointCardProps {
  field: FieldView
  /** The question for the customer, written by the workflow. Not every point has one. */
  question: string | undefined
  onDecide: (decision: Decision) => void
  onUndo: () => void
  renderQuote: (entry: Entry) => ReactNode
}

/** One marked field: the evidence, the question for the customer, and the place where a person decides. */
function OpenPointCard({ field, question, onDecide, onUndo, renderQuote }: OpenPointCardProps) {
  const [typed, setTyped] = useState('')
  const decision = field.entscheidung

  function submitTyped(event: FormEvent) {
    event.preventDefault()
    const wert = typed.trim()
    if (wert !== '') onDecide({ wert, art: 'eingetragen' })
  }

  return (
    <article
      className={cn(
        'rounded-2xl border border-l-[7px] border-linen-300 bg-card px-5 py-5 transition-colors duration-300 sm:px-6',
        decision ? 'border-l-moss' : field.status === 'zitat_fehlt' ? 'border-l-rust' : 'border-l-honey',
      )}
    >
      <header className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
        <h3 className="text-lg font-bold">{field.label}</h3>
        <StatusLabel status={field.anzeigeStatus} />
        {decision && (
          <span className="text-[0.9375rem] text-muted-foreground">vorher: {STATUS_LABELS[field.status]}</span>
        )}
      </header>

      {field.status === 'widerspruch' && (
        <>
          <div className="mt-4 flex flex-col items-stretch gap-3 sm:flex-row sm:gap-5">
            {field.angaben.map((entry, index) => {
              const chosen = decision?.wert === entry.anzeige
              return (
                <div key={index} className="contents">
                  {index > 0 && (
                    <p
                      className={cn('display self-center text-4xl text-honey-ink', decision && 'opacity-30')}
                      aria-hidden="true"
                    >
                      ≠
                    </p>
                  )}
                  <div
                    className={cn(
                      'flex-1 rounded-xl px-5 py-4 transition-[background-color,opacity,box-shadow] duration-300',
                      chosen
                        ? 'bg-moss-soft shadow-[0_0_0_2px_var(--moss)]'
                        : decision
                          ? 'bg-linen-200 opacity-55'
                          : 'bg-honey-soft',
                    )}
                  >
                    <SourceChip source={entry.quelle} />
                    <p className="display tabular mt-2 mb-1.5 text-5xl text-petrol-950">{entry.anzeige}</p>
                    {renderQuote(entry)}
                    {!decision && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-4 flex"
                        onClick={() => onDecide({ wert: entry.anzeige, art: 'gewaehlt' })}
                      >
                        {entry.anzeige} gilt
                      </Button>
                    )}
                    {chosen && (
                      <p className="mt-3 flex items-center gap-1.5 font-semibold text-moss">
                        <CheckIcon className="size-4" aria-hidden="true" />
                        Gilt
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
          {!decision && (
            <p className="mt-3.5 text-muted-foreground">
              Die KI wählt keinen der Werte aus. Beide bleiben stehen, bis ein Mensch entschieden hat.
            </p>
          )}
        </>
      )}

      {field.status === 'fehlt' && !decision && (
        <p className="mt-3 text-muted-foreground">
          Dazu steht nichts im Fragebogen und nichts im Gespräch. Die KI rät nicht.
        </p>
      )}

      {field.status === 'zitat_fehlt' && (
        <>
          <ul className="mt-4 space-y-3">
            {field.angaben.map((entry, index) => (
              <li key={index}>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold">{entry.anzeige}</span>
                  <SourceChip source={entry.quelle} />
                </p>
                <div className="mt-0.5">{renderQuote(entry)}</div>
              </li>
            ))}
          </ul>
          {!decision && (
            <p className="mt-3.5 text-muted-foreground">
              Bitte im Originaltext nachlesen. Diese Angabe geht nicht ungeprüft weiter.
            </p>
          )}
        </>
      )}

      {!decision && question && (
        <p className="mt-4 border-t border-dashed border-linen-300 pt-4">
          <strong>Frage an den Kunden:</strong> {question}
        </p>
      )}

      {!decision && field.status === 'fehlt' && (
        <form onSubmit={submitTyped} className="mt-4 flex flex-wrap items-end gap-2.5">
          <label className="min-w-56 flex-1">
            <span className="mb-1.5 block text-sm font-medium">Antwort des Kunden eintragen</span>
            <Input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              placeholder="zum Beispiel: Früh- und Spätdienst"
              className="border-linen-300 text-base md:text-[0.9375rem]"
            />
          </label>
          <Button type="submit" variant="outline" disabled={typed.trim() === ''}>
            Übernehmen
          </Button>
        </form>
      )}

      {!decision && field.status === 'zitat_fehlt' && (
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() => onDecide({ wert: joinedValue(field), art: 'geprueft' })}
        >
          Im Original nachgelesen, die Angabe stimmt
        </Button>
      )}

      {decision && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-dashed border-linen-300 pt-4">
          <p>
            <strong>Gilt: {decision.wert}.</strong>{' '}
            <span className="text-muted-foreground">
              {decision.art === 'gewaehlt'
                ? 'Von Hand gewählt.'
                : decision.art === 'eingetragen'
                  ? 'Von Hand eingetragen.'
                  : 'Im Original nachgelesen.'}
            </span>
          </p>
          <Button variant="ghost" size="sm" onClick={onUndo}>
            <Undo2Icon aria-hidden="true" />
            Rückgängig
          </Button>
        </div>
      )}
    </article>
  )
}
