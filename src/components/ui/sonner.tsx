import { Toaster as Sonner, type ToasterProps } from 'sonner'
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from 'lucide-react'

/** Toasts. Light theme only: the app has no dark mode. */
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4.5 text-moss" />,
        info: <InfoIcon className="size-4.5 text-petrol-700" />,
        warning: <TriangleAlertIcon className="size-4.5 text-amber" />,
        error: <OctagonXIcon className="size-4.5 text-rust" />,
        loading: <Loader2Icon className="size-4.5 animate-spin text-petrol-700" />,
      }}
      toastOptions={{
        classNames: {
          toast: 'font-sans !shadow-float !gap-2.5 !py-3.5',
          title: '!text-sm !font-medium',
          description: '!text-sm !text-muted-foreground',
          actionButton: '!h-8 !rounded-md !bg-petrol-50 !px-3 !text-sm !font-medium !text-petrol-800',
        },
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'calc(var(--radius) * 1.2)',
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
