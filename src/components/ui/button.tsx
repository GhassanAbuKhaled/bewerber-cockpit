import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'
import { Slot } from 'radix-ui'

const buttonVariants = cva(
  "group/button focus-ring inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent bg-clip-padding font-medium whitespace-nowrap transition-colors duration-150 select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-petrol-800',
        // The one warm call to action, made for the petrol stage.
        honey: 'bg-honey text-petrol-950 hover:bg-honey-200',
        whatsapp: 'bg-moss text-white hover:bg-[color-mix(in_srgb,var(--moss),black_12%)]',
        outline:
          'border-linen-300 bg-card text-foreground hover:border-petrol-300 hover:bg-petrol-50 aria-expanded:bg-petrol-50',
        // An outline that sits on petrol.
        'outline-chalk': 'border-white/25 bg-transparent text-chalk hover:bg-white/10',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-petrol-100',
        ghost: 'text-foreground hover:bg-linen-200 aria-expanded:bg-linen-200',
        'ghost-chalk': 'text-chalk hover:bg-white/10',
        destructive: 'bg-rust-soft text-rust hover:bg-[color-mix(in_srgb,var(--rust-soft),var(--rust)_12%)]',
        link: 'h-auto rounded-sm p-0 text-primary underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-8 gap-1.5 px-3 text-sm',
        default: 'h-10 gap-2 px-4 text-sm',
        lg: 'h-12 gap-2 px-5 text-base',
        // Thumb-sized: the applicant's phone.
        touch: "h-14 gap-2.5 rounded-xl px-6 text-base [&_svg:not([class*='size-'])]:size-5",
        icon: 'size-10',
        'icon-sm': 'size-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : 'button'

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
