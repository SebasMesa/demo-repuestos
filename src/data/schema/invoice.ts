import type { BaseEntity } from './common'

export type PaymentMethod = 'CASH' | 'TRANSFER' | 'CARD' | 'CREDIT'

export interface PaymentItem {
  method: PaymentMethod
  amount: number
  reference?: string // Número de transacción o voucher
}

export type InvoiceStatus = 'PAID' | 'PARTIAL' | 'PENDING' | 'OVERDUE' | 'CANCELLED'

export interface InvoiceLineItem {
  id: string
  productId: string
  sku: string
  name: string
  quantity: number
  unitPrice: number         // Precio unitario
  unitCost: number          // Costo unitario para trazabilidad de margen
  discountPercentage: number
  discountAmount: number
  taxRate: number           // IVA (ej. 0.19)
  taxAmount: number
  subtotal: number          // (quantity * unitPrice) - discountAmount
  total: number             // subtotal + taxAmount
}

export interface PaymentRecord {
  id: string
  date: string
  amount: number
  method: PaymentMethod
  reference?: string
  notes?: string
  recordedByUserId: string
  recordedByUserName: string
}

export interface Invoice extends BaseEntity {
  number: string                 // Consecutivo fiscal (ej. "FAC-0001")
  customerId: string
  customerName: string
  customerDocNumber: string
  sellerId: string
  sellerName: string
  
  issueDate: string              // Fecha de expedición (ISO)
  dueDate: string                // Fecha de vencimiento (ISO)
  
  items: InvoiceLineItem[]
  
  // Totales
  subtotal: number               // Suma de subtotales
  totalDiscount: number          // Total descuentos
  globalDiscountPct?: number     // Descuento global aplicado (%)
  taxRate: number                // Tarifa general de IVA (0.19)
  taxAmount: number              // Total IVA
  withholdingTaxRate?: number    // Retención en la fuente (ej. 0.025)
  withholdingTaxAmount?: number
  total: number                  // Total neto a pagar
  
  // Estado de Pago y Cartera
  payments: PaymentRecord[]
  paidAmount: number             // Total abonado
  balance: number                // Saldo pendiente (total - paidAmount)
  status: InvoiceStatus
  
  isOverdue: boolean
  daysOverdue: number
  
  // Metadatos
  notes?: string
  cancelledAt?: string
  cancelReason?: string
}

export interface InvoiceFilters {
  query?: string
  status?: InvoiceStatus
  customerId?: string
  sellerId?: string
  dateFrom?: string
  dateTo?: string
  isOverdue?: boolean
}

export interface CreateInvoiceInput {
  customerId: string
  items: {
    productId: string
    quantity: number
    unitPrice: number
    discountPercentage?: number
  }[]
  globalDiscountPct?: number
  payments: PaymentItem[]
  dueDate?: string
  notes?: string
  withholdingTaxRate?: number
}
