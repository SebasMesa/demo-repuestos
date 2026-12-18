import type { BaseEntity } from './common'

export type MovementType =
  | 'INITIAL'        // Inventario inicial de apertura
  | 'PURCHASE'       // Entrada por recepción de orden de compra
  | 'SALE'           // Salida por factura de venta
  | 'ADJUSTMENT_IN'  // Ajuste positivo (auditoría / sobrante)
  | 'ADJUSTMENT_OUT' // Ajuste negativo (merma / daño / baja)
  | 'RETURN'         // Entrada por devolución de cliente
  | 'WARRANTY'       // Salida por garantía a proveedor

export interface StockMovement extends BaseEntity {
  productId: string
  type: MovementType
  quantity: number           // Positivo para entradas, negativo para salidas
  unitCost: number          // Costo unitario al momento del movimiento
  balanceBefore: number     // Existencia previa
  balanceAfter: number      // Existencia posterior (Kardex)
  referenceId?: string      // ID de Factura, Orden de Compra o Ajuste
  referenceNumber?: string  // FAC-0012, OC-0004, etc.
  reason: string            // Justificación obligatoria para auditoría
  userId: string            // Usuario que ejecutó la operación
  userName: string
}
