import { z } from 'zod'

export const stockAdjustmentSchema = z.object({
  quantityChange: z
    .number({ invalid_type_error: 'Debe ingresar una cantidad numérica' })
    .refine((val) => val !== 0, {
      message: 'La cantidad de ajuste debe ser distinta de cero (+ para entrada, - para salida)',
    }),
  reason: z.enum(
    ['AUDIT_SURPLUS', 'SCRAP_DAMAGE', 'WARRANTY_RETURN', 'PHYSICAL_INVENTORY'],
    { required_error: 'Debe seleccionar un motivo de ajuste' }
  ),
  justification: z
    .string()
    .min(6, 'La justificación es obligatoria y debe tener al menos 6 caracteres')
    .max(500, 'La justificación no puede exceder 500 caracteres')
    .refine((val) => val.trim().length > 0, {
      message: 'La justificación no puede consistir únicamente en espacios en blanco',
    }),
})

export type StockAdjustmentFormData = z.infer<typeof stockAdjustmentSchema>
