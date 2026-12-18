import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/components/ui/select'
import { stockAdjustmentSchema, type StockAdjustmentFormData } from '../schemas/stockAdjustmentSchema'
import { useAdjustStock } from '../hooks/useProducts'
import { useAuthStore } from '@/stores/authStore'
import type { Product } from '@/data/schema/product'
import { AlertCircle, ArrowDownRight, ArrowUpRight, Scale } from 'lucide-react'

interface StockAdjustmentModalProps {
  product: Product | null
  open: boolean
  onClose: () => void
}

export function StockAdjustmentModal({
  product,
  open,
  onClose,
}: StockAdjustmentModalProps) {
  const user = useAuthStore((s) => s.user)
  const adjustStockMutation = useAdjustStock()

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StockAdjustmentFormData>({
    resolver: zodResolver(stockAdjustmentSchema),
    defaultValues: {
      quantityChange: 0,
      reason: 'PHYSICAL_INVENTORY',
      justification: '',
    },
  })

  const currentChange = watch('quantityChange') || 0
  const currentStock = product?.currentStock || 0
  const resultingStock = currentStock + Number(currentChange)

  const onSubmit = async (data: StockAdjustmentFormData) => {
    if (!product || !user) return

    try {
      await adjustStockMutation.mutateAsync({
        id: product.id,
        adjustment: {
          quantityChange: Number(data.quantityChange),
          reason: data.reason,
          justification: data.justification.trim(),
          userId: user.id,
          userName: user.name,
        },
      })
      reset()
      onClose()
    } catch {
      // Error manejado en el hook con toast
    }
  }

  const handleClose = () => {
    reset()
    onClose()
  }

  if (!product) return null

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary">
            <Scale className="h-5 w-5" />
            <DialogTitle>Ajuste Manual de Inventario</DialogTitle>
          </div>
          <DialogDescription className="pt-1">
            {product.sku} — <span className="font-semibold text-foreground">{product.technicalName}</span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
          {/* Tarjeta de Comparativa de Existencias */}
          <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-muted/50 border border-border text-center">
            <div>
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Stock Actual</span>
              <p className="text-base font-bold text-foreground tabular-nums">{currentStock}</p>
            </div>
            <div className="border-x border-border/80">
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Variación</span>
              <p
                className={`text-base font-bold tabular-nums flex items-center justify-center gap-0.5 ${
                  currentChange > 0
                    ? 'text-emerald-600'
                    : currentChange < 0
                    ? 'text-rose-600'
                    : 'text-muted-foreground'
                }`}
              >
                {currentChange > 0 && <ArrowUpRight className="h-4 w-4" />}
                {currentChange < 0 && <ArrowDownRight className="h-4 w-4" />}
                {currentChange > 0 ? `+${currentChange}` : currentChange}
              </p>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-muted-foreground">Saldo Resultante</span>
              <p
                className={`text-base font-bold tabular-nums ${
                  resultingStock < 0 ? 'text-destructive' : 'text-foreground'
                }`}
              >
                {resultingStock}
              </p>
            </div>
          </div>

          {resultingStock < 0 && (
            <div className="flex items-center gap-2 p-2.5 rounded-md bg-destructive/10 text-destructive text-xs border border-destructive/20">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>El saldo físico resultante no puede ser negativo.</span>
            </div>
          )}

          {/* Cantidad de Variación */}
          <div className="space-y-1.5">
            <Label htmlFor="quantityChange">Cantidad de Ajuste (+ para ingreso, - para salida)</Label>
            <Input
              id="quantityChange"
              type="number"
              step="1"
              placeholder="Ej. +5 o -2"
              {...register('quantityChange', { valueAsNumber: true })}
            />
            {errors.quantityChange && (
              <p className="text-xs text-destructive">{errors.quantityChange.message}</p>
            )}
          </div>

          {/* Motivo */}
          <div className="space-y-1.5">
            <Label htmlFor="reason">Motivo del Ajuste</Label>
            <Select
              defaultValue="PHYSICAL_INVENTORY"
              onValueChange={(val) =>
                setValue('reason', val as StockAdjustmentFormData['reason'])
              }
            >
              <SelectTrigger id="reason">
                <SelectValue placeholder="Seleccione un motivo..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PHYSICAL_INVENTORY">Auditoría / Conteo físico periódico</SelectItem>
                <SelectItem value="AUDIT_SURPLUS">Sobrante encontrado en bodega</SelectItem>
                <SelectItem value="SCRAP_DAMAGE">Merma / Daño físico de empaque o pieza</SelectItem>
                <SelectItem value="WARRANTY_RETURN">Baja por garantía a proveedor</SelectItem>
              </SelectContent>
            </Select>
            {errors.reason && (
              <p className="text-xs text-destructive">{errors.reason.message}</p>
            )}
          </div>

          {/* Justificación obligatoria */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="justification">
                Justificación Obligatoria <span className="text-destructive">*</span>
              </Label>
              <span className="text-[10px] text-muted-foreground">Mínimo 6 caracteres</span>
            </div>
            <textarea
              id="justification"
              rows={3}
              placeholder="Describe el motivo del ajuste de existencias..."
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:border-ring disabled:cursor-not-allowed disabled:opacity-50"
              {...register('justification')}
            />
            {errors.justification && (
              <p className="text-xs text-destructive">{errors.justification.message}</p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || resultingStock < 0 || currentChange === 0}
            >
              {isSubmitting ? 'Guardando...' : 'Aplicar Ajuste'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
