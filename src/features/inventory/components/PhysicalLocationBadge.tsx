import { MapPin } from 'lucide-react'
import type { PhysicalLocation } from '@/data/schema/product'
import { cn } from '@/shared/lib/utils'

interface PhysicalLocationBadgeProps {
  location: PhysicalLocation
  compact?: boolean
  className?: string
}

export function PhysicalLocationBadge({
  location,
  compact = false,
  className,
}: PhysicalLocationBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] bg-[var(--surface-2)] text-[13px] font-mono text-[var(--ink-2)] select-none whitespace-nowrap',
        className
      )}
      title={`Estante ${location.rack}, fila ${location.shelf}, nivel ${location.level}, gaveta ${location.bin}`}
    >
      <MapPin className="h-3.5 w-3.5 text-[var(--ink-2)] shrink-0" aria-hidden="true" />
      <span className="text-[var(--ink)] font-medium">
        {compact
          ? `${location.rack}/${location.bin}`
          : `${location.rack}/${location.shelf}/${location.level}/${location.bin}`}
      </span>
    </span>
  )
}
