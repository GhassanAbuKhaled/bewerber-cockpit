import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import { isStatus, STATUS_LABELS, type ApplicationStatus } from './labels'
import { useUpdateStatus } from './queries'

interface Movable {
  id: string
  status: string
  name: string
}

/**
 * Changes the status of an application (drag and drop on the board) and shows
 * the new place at once: the move is kept locally until the database has
 * confirmed it and the list is re-read. The toast offers to take it back.
 */
export function useStatusMove() {
  const { mutateAsync } = useUpdateStatus()
  const [moving, setMoving] = useState<Record<string, ApplicationStatus>>({})

  const move = useCallback(
    async function move(application: Movable, next: ApplicationStatus, undoable = true): Promise<void> {
      const previous = application.status
      if (previous === next) return

      setMoving((current) => ({ ...current, [application.id]: next }))
      try {
        await mutateAsync({ id: application.id, status: next })
        toast.success(`Status geändert: ${STATUS_LABELS[next]}`, {
          description: application.name,
          action:
            undoable && isStatus(previous)
              ? { label: 'Rückgängig', onClick: () => void move({ ...application, status: next }, previous, false) }
              : undefined,
        })
      } catch {
        toast.error('Der Status konnte nicht geändert werden.')
      } finally {
        setMoving((current) => {
          const { [application.id]: _settled, ...rest } = current
          return rest
        })
      }
    },
    [mutateAsync],
  )

  return { move, moving }
}
