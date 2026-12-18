import { Badge } from '@/shared/components/ui/badge'
import type { StockHealthStatus } from '@/data/schema/product'
import { STOCK_HEALTH_LABELS } from '@/domain'

interface StockHealthBadgeProps {
  status: StockHealthStatus
  currentStock?: number
}

export function StockHealthBadge({ status, currentStock }: StockHealthBadgeProps) {
  const label = STOCK_HEALTH_LABELS[status]
  const qtyText = currentStock !== undefined ? ` (${currentStock})` : ''

  switch (status) {
    case 'HEALTHY':
      return (
        <Badge variant="success" className="gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--ok)] shrink-0" aria-hidden="true" />
          <span>{label}{qtyText}</span>
        </Badge>
      )
    case 'LOW':
      return (
        <Badge variant="warning" className="gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--warn)] shrink-0" aria-hidden="true" />
          <span>{label}{qtyText}</span>
        </Badge>
      )
    case 'OUT_OF_STOCK':
      return (
        <Badge variant="danger" className="gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--bad)] shrink-0" aria-hidden="true" />
          <span>{label} (0)</span>
        </Badge>
      )
    case 'OVERSTOCK':
      return (
        <Badge variant="default" className="gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] shrink-0" aria-hidden="true" />
          <span>{label}{qtyText}</span>
        </Badge>
      )
    default:
      return <Badge variant="outline">—</Badge>
  }
}
