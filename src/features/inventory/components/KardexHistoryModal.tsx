import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table'
import { Badge } from '@/shared/components/ui/badge'
import { Skeleton } from '@/shared/components/ui/skeleton'
import { useProductKardex } from '../hooks/useProducts'
import { formatDateTime } from '@/shared/lib/dates'
import { formatCOP } from '@/shared/lib/currency'
import { MOVEMENT_TYPE_LABELS } from '@/domain'
import { useAuthStore } from '@/stores/authStore'
import type { Product } from '@/data/schema/product'
import type { MovementType } from '@/data/schema/stock-movement'
import { History, ArrowDownLeft, ArrowUpRight } from 'lucide-react'

interface KardexHistoryModalProps {
  product: Product | null
  open: boolean
  onClose: () => void
}

export function KardexHistoryModal({
  product,
  open,
  onClose,
}: KardexHistoryModalProps) {
  const { data: movements, isLoading } = useProductKardex(product?.id)
  const isAdmin = useAuthStore((s) => s.user?.role === 'ADMIN')

  const movementBadgeVariant: Record<MovementType, 'default' | 'success' | 'warning' | 'danger' | 'secondary'> = {
    INITIAL: 'secondary',
    PURCHASE: 'success',
    SALE: 'default',
    ADJUSTMENT_IN: 'success',
    ADJUSTMENT_OUT: 'warning',
    RETURN: 'success',
    WARRANTY: 'danger',
  }

  if (!product) return null

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary">
            <History className="h-5 w-5" />
            <DialogTitle>Movimientos de inventario</DialogTitle>
          </div>
          <DialogDescription>
            Historial de entradas, salidas y saldo para {product.sku} —{' '}
            <span className="font-semibold text-foreground">{product.technicalName}</span>
          </DialogDescription>
        </DialogHeader>

        {/* Resumen actual (costos visibles solo para Admin) */}
        <div className={`grid ${isAdmin ? 'grid-cols-3' : 'grid-cols-1'} gap-3 p-3 rounded-lg bg-muted/40 border border-border text-xs`}>
          <div>
            <span className="text-muted-foreground font-medium">Existencia actual:</span>{' '}
            <span className="font-bold text-foreground tabular-nums">{product.currentStock} unidades</span>
          </div>
          {isAdmin && (
            <>
              <div>
                <span className="text-muted-foreground font-medium">Costo promedio:</span>{' '}
                <span className="font-bold text-foreground tabular-nums">{formatCOP(product.averageCost)}</span>
              </div>
              <div>
                <span className="text-muted-foreground font-medium">Último costo:</span>{' '}
                <span className="font-bold text-foreground tabular-nums">{formatCOP(product.lastPurchaseCost)}</span>
              </div>
            </>
          )}
        </div>

        {/* Tabla de Movimientos */}
        <div className="flex-1 overflow-y-auto mt-2">
          {isLoading ? (
            <div className="space-y-2 py-4">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : !movements || movements.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              No hay movimientos registrados para este repuesto.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[140px]">Fecha / Hora</TableHead>
                  <TableHead className="w-[100px]">Tipo</TableHead>
                  <TableHead className="w-[110px]">Referencia</TableHead>
                  <TableHead className="text-right w-[90px]">Cantidad</TableHead>
                  {isAdmin && <TableHead className="text-right w-[110px]">Costo unit.</TableHead>}
                  <TableHead className="text-right w-[100px]">Saldo</TableHead>
                  <TableHead>Responsable / Motivo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.map((m) => {
                  const badgeVariant = movementBadgeVariant[m.type] || 'secondary'
                  const badgeLabel = MOVEMENT_TYPE_LABELS[m.type] || m.type
                  const isPositive = m.quantity > 0

                  return (
                    <TableRow key={m.id}>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTime(m.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={badgeVariant} className="text-[11px] px-1.5 py-0">
                          {badgeLabel}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium text-foreground">
                        {m.referenceNumber || '—'}
                      </TableCell>
                      <TableCell className="text-right">
                        <span
                          className={`inline-flex items-center gap-0.5 font-bold text-xs tabular-nums ${
                            isPositive ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {isPositive ? (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowDownLeft className="h-3.5 w-3.5" />
                          )}
                          {isPositive ? `+${m.quantity}` : m.quantity}
                        </span>
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right text-xs tabular-nums">
                          {formatCOP(m.unitCost)}
                        </TableCell>
                      )}
                      <TableCell className="text-right font-bold text-xs tabular-nums text-foreground">
                        {m.balanceAfter}
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className="font-medium text-foreground">{m.userName}</span>
                        <p className="text-[11px] text-muted-foreground truncate max-w-xs" title={m.reason}>
                          {m.reason}
                        </p>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
