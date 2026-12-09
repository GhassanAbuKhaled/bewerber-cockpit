import { cn } from 'cn'
import { toast } from 'sonner'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { isStatus, STATUS_LABELS, STATUSES } from '@/lib/labels'
import { useUpdateStatus } from '@/lib/queries'
import { STATUS_TONE } from '@/lib/score-style'

export function StatusDot({ status, className }: { status: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'size-2 shrink-0 rounded-full',
        isStatus(status) ? STATUS_TONE[status].dot : 'bg-linen-300',
        className,
      )}
    />
  )
}

export function StatusChip({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-full px-2.5 text-[0.8125rem] font-medium',
        isStatus(status) ? STATUS_TONE[status].chip : 'bg-linen-200 text-muted-foreground',
        className,
      )}
    >
      {isStatus(status) ? STATUS_LABELS[status] : status}
    </span>
  )
}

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
            onSuccess: () => toast.success(`Status geändert: ${STATUS_LABELS[next]}`, { description: name }),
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
            <StatusDot status={value} />
            {STATUS_LABELS[value]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
