import { cn } from 'cn'
import {
  CircleDashedIcon,
  HourglassIcon,
  InboxIcon,
  MessageCircleIcon,
  SparklesIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from 'lucide-react'
import { formatDateTime } from '@/lib/format'
import { isStatus, STATUS_LABELS } from '@/lib/labels'
import type { TimelineEvent } from '@/lib/timeline'

interface Entry {
  icon: LucideIcon
  tone: string
  title: string
  at?: string | null
  detail?: React.ReactNode
}

function toEntry(event: TimelineEvent): Entry {
  switch (event.kind) {
    case 'received':
      return { icon: InboxIcon, tone: 'bg-petrol-50 text-petrol-700', title: 'Kurzbewerbung eingegangen', at: event.at }
    case 'scored':
      return {
        icon: SparklesIcon,
        tone: 'bg-moss-soft text-moss',
        title: event.byN8n ? 'Von n8n bewertet' : 'Beispielbewertung (Demo-Daten)',
        at: event.at,
        detail: <span className="tabular">Score {event.score} von 100</span>,
      }
    case 'scoring-pending':
      return {
        icon: HourglassIcon,
        tone: 'bg-honey-soft text-honey-ink',
        title: 'Bewertung ausstehend',
        detail: 'Die Bewerbung ist gespeichert. Die Bewertung folgt, sobald der Workflow läuft.',
      }
    case 'scoring-failed':
      return {
        icon: TriangleAlertIcon,
        tone: 'bg-rust-soft text-rust',
        title: 'Bewertung fehlgeschlagen',
        detail: 'Mit „Erneut bewerten“ lässt sie sich nachholen.',
      }
    case 'contact':
      return {
        icon: MessageCircleIcon,
        tone: 'bg-moss-soft text-moss',
        title: event.channel === 'whatsapp' ? 'Per WhatsApp kontaktiert' : 'Kontakt protokolliert',
        at: event.at,
        detail: (
          <details className="group/details">
            <summary className="focus-ring w-fit cursor-pointer rounded-sm font-medium text-primary underline-offset-4 hover:underline">
              Nachricht anzeigen
            </summary>
            <p className="mt-2 rounded-xl rounded-tl-sm bg-linen-200 px-3.5 py-2.5 whitespace-pre-line text-foreground">
              {event.body}
            </p>
          </details>
        ),
      }
    case 'status':
      return {
        icon: CircleDashedIcon,
        tone: 'bg-petrol-700 text-white',
        title: `Status: ${isStatus(event.status) ? STATUS_LABELS[event.status] : event.status}`,
        at: event.at,
      }
  }
}

/** What happened to this application, oldest first. */
export function Timeline({ events }: { events: TimelineEvent[] }) {
  return (
    <ol>
      {events.map((event, index) => {
        const entry = toEntry(event)
        const Icon = entry.icon
        const key = event.kind === 'contact' ? event.id : event.kind
        return (
          <li key={key} className="relative flex gap-3.5 pb-5 last:pb-0">
            {index < events.length - 1 && (
              <span className="absolute top-8 bottom-0 left-4 w-px -translate-x-1/2 bg-linen-300" aria-hidden="true" />
            )}
            <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full', entry.tone)}>
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <p className="leading-snug font-medium">{entry.title}</p>
              {entry.at && (
                <time dateTime={entry.at} className="tabular block text-[0.8125rem] text-muted-foreground">
                  {formatDateTime(entry.at)}
                </time>
              )}
              {entry.detail && <div className="mt-1 text-sm text-muted-foreground">{entry.detail}</div>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
