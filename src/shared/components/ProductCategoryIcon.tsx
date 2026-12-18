import type { TechnicalCategory } from '@/data/schema/product'
import { CATEGORY_LABELS } from '@/domain'
import { cn } from '@/shared/lib/utils'
import {
  BatteryCharging,
  Cog,
  Disc,
  Droplets,
  Filter,
  Flame,
  Hammer,
  Settings2,
  Tractor,
  Zap,
  type LucideIcon,
} from 'lucide-react'

const CATEGORY_ICONS: Record<TechnicalCategory, LucideIcon> = {
  FILTERS: Filter,
  IGNITION: Flame,
  BRAKES: Disc,
  SUSPENSION: Settings2,
  ENGINE_BELTS: Cog,
  BATTERIES: BatteryCharging,
  LUBRICANTS: Droplets,
  POWER_TOOLS: Zap,
  HAND_TOOLS: Hammer,
  HEAVY_MACHINERY: Tractor,
}

interface ProductCategoryIconProps {
  category: TechnicalCategory
  size?: 'sm' | 'md' | 'lg'
  showLabel?: boolean
  className?: string
}

/**
 * Representación visual offline por categoría técnica (corrección F17).
 * Sustituye fotos externas rotas o dependientes de internet por iconos propios.
 */
export function ProductCategoryIcon({
  category,
  size = 'md',
  showLabel = false,
  className,
}: ProductCategoryIconProps) {
  const Icon = CATEGORY_ICONS[category]
  const label = CATEGORY_LABELS[category]

  const iconSizes = {
    sm: 'h-4 w-4',
    md: 'h-6 w-6',
    lg: 'h-12 w-12',
  } as const

  if (!showLabel) {
    return (
      <span
        className={cn('inline-flex items-center justify-center text-muted-foreground', className)}
        title={label}
        aria-label={label}
      >
        <Icon className={iconSizes[size]} aria-hidden="true" />
      </span>
    )
  }

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-lg border border-border bg-muted/30 p-4 text-center',
        className
      )}
    >
      <Icon className={cn(iconSizes[size], 'text-primary')} aria-hidden="true" />
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
    </div>
  )
}
