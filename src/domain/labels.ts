import type { CustomerSegment } from '@/data/schema/customer'
import type { InvoiceStatus, PaymentMethod } from '@/data/schema/invoice'
import type { StockHealthStatus, TechnicalCategory } from '@/data/schema/product'
import type { MovementType } from '@/data/schema/stock-movement'

/** Identificador del negocio ficticio usado en toda la demo. */
export const DEMO_BUSINESS_ID = 'demo_repuestos_la_muestra'

/** Identificador del cliente genérico de mostrador (solo contado). */
export const WALK_IN_CUSTOMER_ID = 'cust_mostrador'

/** Identidad pública ficticia centralizada (sección 5.1 del plan). */
export const DEMO_COMPANY = {
  name: 'Repuestos La Muestra',
  subtitle: 'Demo con datos inventados',
  docNumber: '000.000.000-0',
  address: 'Calle de Ejemplo 123',
  city: 'Ciudad de Ejemplo',
  phone: '300 000 0000',
  email: 'hola@example.com',
  website: 'example.com',
  taxRegime: 'Responsable de IVA' as const,
} as const

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  PAID: 'Pagada',
  PARTIAL: 'Abonada',
  PENDING: 'Pendiente',
  OVERDUE: 'Vencida',
  CANCELLED: 'Anulada',
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Efectivo',
  TRANSFER: 'Transferencia',
  CARD: 'Tarjeta',
  CREDIT: 'Crédito',
}

export const STOCK_HEALTH_LABELS: Record<StockHealthStatus, string> = {
  HEALTHY: 'Disponible',
  LOW: 'Bajo',
  OUT_OF_STOCK: 'Agotado',
  OVERSTOCK: 'Excedente',
}

export const CATEGORY_LABELS: Record<TechnicalCategory, string> = {
  FILTERS: 'Filtros',
  IGNITION: 'Encendido',
  BRAKES: 'Frenos',
  SUSPENSION: 'Suspensión',
  ENGINE_BELTS: 'Correas',
  BATTERIES: 'Baterías',
  LUBRICANTS: 'Lubricantes',
  POWER_TOOLS: 'Herramientas eléctricas',
  HAND_TOOLS: 'Herramientas manuales',
  HEAVY_MACHINERY: 'Maquinaria pesada',
}

export const CUSTOMER_SEGMENT_LABELS: Record<CustomerSegment, string> = {
  WORKSHOP: 'Taller',
  CONTRACTOR: 'Contratista',
  INDUSTRIAL: 'Industrial',
  RETAIL: 'Mostrador',
}

export const PRICE_TIER_LABELS: Record<'PUBLIC' | 'WHOLESALE', string> = {
  PUBLIC: 'Público',
  WHOLESALE: 'Mayorista',
}

export const MOVEMENT_TYPE_LABELS: Record<MovementType, string> = {
  INITIAL: 'Saldo inicial',
  PURCHASE: 'Entrada por compra',
  SALE: 'Salida por venta',
  ADJUSTMENT_IN: 'Ajuste de entrada',
  ADJUSTMENT_OUT: 'Ajuste de salida',
  RETURN: 'Devolución por anulación',
  WARRANTY: 'Salida por garantía',
}

export const USER_ROLE_LABELS: Record<'ADMIN' | 'SELLER', string> = {
  ADMIN: 'Administrador',
  SELLER: 'Vendedor',
}
