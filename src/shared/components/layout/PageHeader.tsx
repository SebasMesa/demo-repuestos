import { cn } from '@/shared/lib/utils'

interface PageHeaderProps {
  title: string
  subtitle?: string
  badge?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}

export function PageHeader({
  title,
  subtitle,
  badge,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-2.5 pb-3 md:pb-4 md:flex-row md:items-center md:justify-between border-b border-[var(--line)]',
        className
      )}
    >
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[22px] md:text-[26px] font-semibold tracking-[-0.02em] leading-tight text-[var(--ink)]">
            {title}
          </h1>
          {badge}
        </div>
        {subtitle && (
          <p className="text-[14px] md:text-[15px] text-[var(--ink-2)] leading-snug">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
    </div>
  )
}
