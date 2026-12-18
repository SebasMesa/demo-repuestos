import * as React from 'react'
import { cn } from '@/shared/lib/utils'

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'danger'
}

export function Badge({
  className,
  variant = 'default',
  ...props
}: BadgeProps) {
  const variants: Record<string, string> = {
    default: 'bg-[var(--accent-soft)] text-[var(--accent)] border border-transparent',
    secondary: 'bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--line)]',
    outline: 'bg-transparent text-[var(--ink)] border border-[var(--line)]',
    success: 'bg-[var(--ok-bg)] text-[var(--ok)] border border-transparent',
    warning: 'bg-[var(--warn-bg)] text-[var(--warn)] border border-transparent',
    danger: 'bg-[var(--bad-bg)] text-[var(--bad)] border border-transparent',
  }

  return (
    <div
      className={cn(
        'inline-flex items-center whitespace-nowrap shrink-0 rounded-[6px] px-2 py-0.5 text-[13px] font-medium leading-tight',
        variants[variant],
        className
      )}
      {...props}
    />
  )
}
