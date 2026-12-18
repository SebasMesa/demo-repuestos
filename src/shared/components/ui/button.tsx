import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '@/shared/lib/utils'

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'ghost' | 'link' | 'success'
  size?: 'default' | 'sm' | 'lg' | 'icon'
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'

    const baseStyles =
      'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[6px] text-[14px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none'

    const variants: Record<string, string> = {
      default: 'bg-[var(--accent)] text-[var(--accent-fg)] hover:opacity-92',
      secondary:
        'bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--line)] hover:bg-[var(--line)]/50',
      destructive: 'bg-[var(--bad)] text-[var(--destructive-foreground)] hover:opacity-92',
      outline:
        'border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-2)]',
      ghost: 'text-[var(--ink)] hover:bg-[var(--surface-2)]',
      link: 'text-[var(--accent)] underline-offset-4 hover:underline p-0 h-auto min-h-0',
      success: 'bg-[var(--ok)] text-[var(--success-foreground)] hover:opacity-92',
    }

    const sizes: Record<string, string> = {
      default: 'min-h-[44px] md:min-h-[40px] px-4 py-2',
      sm: 'min-h-[40px] md:min-h-[36px] px-3 py-1.5 text-[13px]',
      lg: 'min-h-[48px] px-5 py-2.5 text-[15px]',
      icon: 'min-h-[44px] min-w-[44px] md:min-h-[38px] md:min-w-[38px] p-0',
    }

    return (
      <Comp
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'
