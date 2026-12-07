import { toast } from 'sonner'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { isStatus, STATUS_LABELS, STATUSES } from '@/lib/labels'
import { useUpdateStatus } from '@/lib/queries'

interface StatusSelectProps {
  applicationId: string
  status: string
  /** Name of the applicant, for the accessible label. */
  name: string
  className?: string
}

export function StatusSelect({ applicationId, status, name, className }: StatusSelectProps) {
  const updateStatus = useUpdateStatus()

  return (
    <Select
      value={status}
      disabled={updateStatus.isPending}
      onValueChange={(next) => {
        if (!isStatus(next) || next === status) return
        updateStatus.mutate(
          { id: applicationId, status: next },
          {
            onSuccess: () => toast.success(`Status geändert: ${STATUS_LABELS[next]}`),
            onError: () => toast.error('Der Status konnte nicht geändert werden.'),
          },
        )
      }}
    >
      <SelectTrigger className={className} aria-label={`Status von ${name}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATUSES.map((value) => (
          <SelectItem key={value} value={value}>
            {STATUS_LABELS[value]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
