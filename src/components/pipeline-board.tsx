import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { cn } from 'cn'
import { GripVerticalIcon } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { useMemo, useState } from 'react'
import { RecommendationChip, ScoreSlot } from '@/components/score-ring'
import { ScoringState } from '@/components/scoring-state'
import { StatusDot } from '@/components/status-select'
import { fullName } from '@/lib/applicant'
import { formatRelative } from '@/lib/format'
import { isStatus, STATUS_LABELS, STATUSES, type ApplicationStatus } from '@/lib/labels'
import type { Application } from '@/lib/queries'

interface PipelineBoardProps {
  applications: Application[]
  onMove: (application: Application, status: ApplicationStatus) => void
  onOpen: (application: Application) => void
}

/** Mouse and touch: the lane under the pointer. Keyboard has no pointer: the lane the card overlaps. */
const laneUnderCard: CollisionDetection = (args) => {
  const underPointer = pointerWithin(args)
  return underPointer.length > 0 ? underPointer : rectIntersection(args)
}

/** Arrow left/right carries the card to the neighbouring lane instead of nudging it by pixels. */
const laneByLane: KeyboardCoordinateGetter = (event, { context, currentCoordinates }) => {
  const direction = event.code === 'ArrowRight' ? 1 : event.code === 'ArrowLeft' ? -1 : 0
  const { collisionRect, droppableContainers, droppableRects, over } = context
  if (direction === 0 || !collisionRect) return undefined

  const lanes = droppableContainers
    .getEnabled()
    .flatMap((container) => {
      const rect = droppableRects.get(container.id)
      return rect ? [{ id: container.id, rect }] : []
    })
    .sort((a, b) => a.rect.left - b.rect.left)

  const cardCenter = collisionRect.left + collisionRect.width / 2
  let index = lanes.findIndex((lane) => lane.id === over?.id)
  if (index === -1) {
    index = lanes.findIndex((lane) => cardCenter >= lane.rect.left && cardCenter <= lane.rect.right)
  }

  const target = lanes[index + direction]
  if (!target) return undefined

  event.preventDefault()
  return {
    x: target.rect.left + (target.rect.width - collisionRect.width) / 2,
    y: currentCoordinates.y,
  }
}

function laneLabel(id: unknown): string {
  return typeof id === 'string' && isStatus(id) ? STATUS_LABELS[id] : ''
}

const ANNOUNCEMENTS: Announcements = {
  onDragStart: ({ active }) => `${active.data.current?.name} aufgenommen.`,
  onDragOver: ({ active, over }) =>
    over ? `${active.data.current?.name} ist über der Spalte ${laneLabel(over.id)}.` : undefined,
  onDragEnd: ({ active, over }) =>
    over
      ? `${active.data.current?.name} in der Spalte ${laneLabel(over.id)} abgelegt.`
      : `${active.data.current?.name} abgelegt.`,
  onDragCancel: () => 'Verschieben abgebrochen.',
}

const INSTRUCTIONS = {
  draggable:
    'Mit der Leertaste aufnehmen, mit den Pfeiltasten links und rechts die Spalte wählen, mit der Leertaste ablegen. Escape bricht ab.',
}

/**
 * The pipeline: one lane per status. Dragging a card to another lane changes
 * the status. Works with mouse, touch (press and hold) and keyboard; the
 * status select in the applicant's drawer does the same without dragging.
 */
export function PipelineBoard({ applications, onMove, onOpen }: PipelineBoardProps) {
  const reduceMotion = useReducedMotion()
  const [activeId, setActiveId] = useState<string | null>(null)

  const sensors = useSensors(
    // A few pixels of travel before a drag starts, so a click still opens the applicant.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Press and hold on touch screens, so the board can still be scrolled.
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: laneByLane }),
  )

  const lanes = useMemo(() => {
    const byStatus = new Map<ApplicationStatus, Application[]>(STATUSES.map((status) => [status, []]))
    for (const application of applications) {
      if (isStatus(application.status)) byStatus.get(application.status)?.push(application)
    }
    return byStatus
  }, [applications])

  const active = activeId ? applications.find((application) => application.id === activeId) : undefined

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null)
    const target = event.over?.id
    const application = applications.find((item) => item.id === event.active.id)
    if (application && typeof target === 'string' && isStatus(target) && target !== application.status) {
      onMove(application, target)
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={laneUnderCard}
      accessibility={{ announcements: ANNOUNCEMENTS, screenReaderInstructions: INSTRUCTIONS }}
      onDragStart={(event) => setActiveId(String(event.active.id))}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div
        role="group"
        aria-label="Pipeline nach Status"
        className="scrollbar-quiet -mx-4 grid snap-x snap-mandatory auto-cols-[80%] grid-flow-col gap-3 overflow-x-auto px-4 pb-3 sm:auto-cols-[minmax(15rem,1fr)] lg:mx-0 lg:snap-none lg:auto-cols-[minmax(0,1fr)] lg:px-0"
      >
        {STATUSES.map((status) => (
          <Lane key={status} status={status} count={lanes.get(status)?.length ?? 0} dragging={activeId !== null}>
            {lanes.get(status)?.map((application) => (
              <DraggableCard
                key={application.id}
                application={application}
                hidden={application.id === activeId}
                onOpen={onOpen}
              />
            ))}
          </Lane>
        ))}
      </div>

      <DragOverlay dropAnimation={reduceMotion ? null : { duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}>
        {active ? (
          <div className="cursor-grabbing rounded-xl border border-petrol-300 bg-card p-3 shadow-float">
            <CardContent application={active} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

function Lane({
  status,
  count,
  dragging,
  children,
}: {
  status: ApplicationStatus
  count: number
  dragging: boolean
  children: React.ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status })

  return (
    <section
      ref={setNodeRef}
      aria-label={`${STATUS_LABELS[status]}, ${count === 1 ? '1 Bewerbung' : `${count} Bewerbungen`}`}
      className={cn(
        'flex min-h-72 snap-center flex-col rounded-2xl border p-2 transition-colors duration-150',
        isOver ? 'border-petrol-600 bg-petrol-50' : 'border-transparent bg-linen-200',
      )}
    >
      <h3 className="flex items-center gap-2 px-2 pt-1.5 pb-2.5 text-sm font-semibold">
        <StatusDot status={status} />
        {STATUS_LABELS[status]}
        <span className="tabular font-normal text-muted-foreground">{count}</span>
      </h3>
      <div className="flex flex-1 flex-col gap-2">
        {children}
        {count === 0 && (
          <p
            className={cn(
              'flex flex-1 items-center justify-center rounded-xl border border-dashed px-3 py-6 text-center text-[0.8125rem] text-muted-foreground',
              dragging ? 'border-petrol-300' : 'border-linen-300',
            )}
          >
            {dragging ? 'Hier ablegen' : 'Keine Bewerbung'}
          </p>
        )}
      </div>
    </section>
  )
}

function DraggableCard({
  application,
  hidden,
  onOpen,
}: {
  application: Application
  hidden: boolean
  onOpen: (application: Application) => void
}) {
  const name = fullName(application)
  const { setNodeRef, setActivatorNodeRef, attributes, listeners } = useDraggable({
    id: application.id,
    data: { name },
  })

  return (
    <article
      ref={setNodeRef}
      {...listeners}
      className={cn(
        'group relative cursor-grab touch-manipulation rounded-xl border border-linen-300 bg-card p-3 shadow-raised transition-[border-color,opacity] duration-150 select-none hover:border-petrol-300',
        hidden && 'opacity-35',
      )}
    >
      <CardContent
        application={application}
        open={
          <button
            type="button"
            onClick={() => onOpen(application)}
            className="focus-ring cursor-pointer rounded-sm text-left leading-snug font-semibold after:absolute after:inset-0 after:rounded-xl"
          >
            {name}
          </button>
        }
        handle={
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`${name} verschieben`}
            className="focus-ring relative z-10 -mt-1 -mr-1.5 flex size-8 shrink-0 cursor-grab items-center justify-center self-start rounded-md text-muted-foreground/70 hover:bg-linen-200 hover:text-foreground"
          >
            <GripVerticalIcon className="size-4" aria-hidden="true" />
          </button>
        }
      />
    </article>
  )
}

function CardContent({
  application,
  open,
  handle,
}: {
  application: Application
  /** The control that opens the applicant. The drag overlay shows the bare name. */
  open?: React.ReactNode
  handle?: React.ReactNode
}) {
  return (
    <>
      <div className="flex items-center gap-2.5">
        <ScoreSlot application={application} size="sm" />
        <div className="min-w-0 flex-1 text-[0.9375rem]">
          {open ?? <p className="leading-snug font-semibold">{fullName(application)}</p>}
        </div>
        {handle}
      </div>
      <p className="mt-2 truncate text-[0.8125rem] text-muted-foreground">{application.job?.title}</p>
      {application.scoring_status === 'done' ? (
        application.ai_summary && (
          <p className="mt-1.5 line-clamp-3 text-[0.8125rem] leading-snug text-pretty">{application.ai_summary}</p>
        )
      ) : (
        <ScoringState application={application} compact className="mt-2" />
      )}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        {application.scoring_status === 'done' ? (
          <RecommendationChip recommendation={application.ai_recommendation} />
        ) : (
          <span />
        )}
        <time dateTime={application.created_at} className="text-xs text-muted-foreground">
          {formatRelative(application.created_at)}
        </time>
      </div>
    </>
  )
}
