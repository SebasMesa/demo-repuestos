import * as React from 'react'
import { cn } from '@/shared/lib/utils'

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      'text-[13px] font-medium text-[var(--ink)] leading-snug peer-disabled:cursor-not-allowed peer-disabled:opacity-60 select-none',
      className
    )}
    {...props}
  />
))
Label.displayName = 'Label'
