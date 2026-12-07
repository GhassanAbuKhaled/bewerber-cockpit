/**
 * The history of one application, built from what the database already
 * stores: receipt, AI scoring, the contact log and the current status.
 *
 * There is no status history table. The last entry is therefore the current
 * status; its time is shown only when the latest change of the row can only
 * have been a status change.
 */
import type { Application, Message } from './queries'

export type TimelineEvent =
  | { kind: 'received'; at: string }
  | { kind: 'scored'; at: string; score: number; byN8n: boolean }
  | { kind: 'scoring-pending' }
  | { kind: 'scoring-failed' }
  | { kind: 'contact'; id: string; at: string; channel: string; body: string }
  | { kind: 'status'; status: string; at: string | null }

type TimelineApplication = Pick<
  Application,
  'created_at' | 'updated_at' | 'status' | 'scoring_status' | 'score' | 'scored_at' | 'scored_by'
>

/** Two writes closer together than this count as one (same transaction, same workflow run). */
const SAME_WRITE_MS = 2000

type Dated = Extract<TimelineEvent, { at: string }>

export function buildTimeline(
  application: TimelineApplication,
  messages: ReadonlyArray<Pick<Message, 'id' | 'created_at' | 'channel' | 'body'>>,
): TimelineEvent[] {
  const dated: Dated[] = []

  if (application.scoring_status === 'done' && application.scored_at && application.score !== null) {
    dated.push({
      kind: 'scored',
      at: application.scored_at,
      score: application.score,
      byN8n: application.scored_by === 'n8n',
    })
  }

  for (const message of messages) {
    dated.push({
      kind: 'contact',
      id: message.id,
      at: message.created_at,
      channel: message.channel,
      body: message.body,
    })
  }

  dated.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))

  const events: TimelineEvent[] = [{ kind: 'received', at: application.created_at }, ...dated]

  if (application.scoring_status === 'pending') events.push({ kind: 'scoring-pending' })
  if (application.scoring_status === 'failed') events.push({ kind: 'scoring-failed' })

  // "Neu" is what the receipt already says.
  if (application.status !== 'neu') {
    const updatedAt = Date.parse(application.updated_at)
    const otherWrites = [application.created_at, ...dated.map((event) => event.at)].map((value) => Date.parse(value))
    const onlyAStatusChange = otherWrites.every((time) => updatedAt - time > SAME_WRITE_MS)
    events.push({
      kind: 'status',
      status: application.status,
      at: onlyAStatusChange ? application.updated_at : null,
    })
  }

  return events
}
