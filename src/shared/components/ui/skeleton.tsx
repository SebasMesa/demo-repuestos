import { cn } from '@/shared/lib/utils'

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-md bg-muted/70', className)}
      {...props}
    />
  )
}
