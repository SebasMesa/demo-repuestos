import type { Customer } from '@/data/schema/customer'
import type { Invoice, InvoiceStatus, PaymentMethod } from '@/data/schema/invoice'
import { WALK_IN_CUSTOMER_ID } from './labels'

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** Retorna la fecha calendario local en formato YYYY-MM-DD. */
export function toLocalYmd(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseYmdUtcMs(ymd: string): number {
  const clean = ymd.slice(0, 10)
  const parts = clean.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    throw new Error(`Fecha inválida: ${ymd}`)
  }
  const [y, m, d] = parts as [number, number, number]
  return Date.UTC(y, m - 1, d)
}

/** Suma o resta días calendario sobre YYYY-MM-DD sin desfases de zona horaria. */
export function addCalendarDaysYmd(ymd: string, days: number): string {
  const utcMs = parseYmdUtcMs(ymd) + days * MS_PER_DAY
  return new Date(utcMs).toISOString().slice(0, 10)
}

/** Diferencia entera en días calendario: (toYmd - fromYmd). */
export function diffCalendarDays(fromYmd: string, toYmd: string): number {
  return Math.round((parseYmdUtcMs(toYmd) - parseYmdUtcMs(fromYmd)) / MS_PER_DAY)
}

/** Convierte YYYY-MM-DD en timestamp ISO estable al mediodía UTC (10:00 a. m. en Colombia). */
export function ymdToMiddayIso(ymd: string): string {
  return `${ymd.slice(0, 10)}T15:00:00.000Z`
}

/**
 * Suma únicamente pagos reales recibidos (efectivo, transferencia o tarjeta).
 * El crédito nunca cuenta como dinero pagado (regla 4.3 / F11).
 */
export function calcularPagadoReal(
  payments: ReadonlyArray<{ method: PaymentMethod; amount: number }>
): number {
  return payments.reduce((sum, p) => {
    if (p.method === 'CREDIT') return sum
    return sum + Math.round(p.amount)
  }, 0)
}

export interface EvaluacionFactura {
  paidAmount: number
  balance: number
  status: InvoiceStatus
  isOverdue: boolean
  daysOverdue: number
}

/**
 * Deriva pagado, saldo, estado y mora al leer una factura contra `fechaReferenciaYmd`.
 */
export function evaluarEstadoFactura(
  invoice: Pick<Invoice, 'total' | 'dueDate' | 'payments' | 'status'>,
  fechaReferenciaYmd: string = toLocalYmd()
): EvaluacionFactura {
  const paidAmount = calcularPagadoReal(invoice.payments)

  if (invoice.status === 'CANCELLED') {
    return {
      paidAmount,
      balance: 0,
      status: 'CANCELLED',
      isOverdue: false,
      daysOverdue: 0,
    }
  }

  const balance = Math.max(0, Math.round(invoice.total) - paidAmount)
  if (balance === 0) {
    return {
      paidAmount,
      balance: 0,
      status: 'PAID',
      isOverdue: false,
      daysOverdue: 0,
    }
  }

  const daysUntilDue = diffCalendarDays(fechaReferenciaYmd, invoice.dueDate.slice(0, 10))
  if (daysUntilDue < 0) {
    return {
      paidAmount,
      balance,
      status: 'OVERDUE',
      isOverdue: true,
      daysOverdue: Math.abs(daysUntilDue),
    }
  }

  return {
    paidAmount,
    balance,
    status: paidAmount > 0 ? 'PARTIAL' : 'PENDING',
    isOverdue: false,
    daysOverdue: 0,
  }
}

/** Calcula la deuda actual de un cliente como la suma de saldos de sus facturas no anuladas. */
export function calcularDeudaCliente(
  customerId: string,
  invoices: ReadonlyArray<Invoice>
): number {
  return invoices.reduce((sum, inv) => {
    if (inv.customerId !== customerId || inv.status === 'CANCELLED') return sum
    return sum + Math.max(0, inv.balance)
  }, 0)
}

/** Fuente única de verdad para el total de cartera abierta (usada por Inicio y Cartera). */
export function calcularTotalCartera(invoices: ReadonlyArray<Invoice>): number {
  return invoices.reduce((sum, inv) => {
    if (inv.status === 'CANCELLED' || inv.balance <= 0) return sum
    return sum + inv.balance
  }, 0)
}

/** Valida si un cliente puede asumir un nuevo saldo a crédito sin exceder su cupo. */
export function validarVentaCredito(params: {
  customer: Pick<Customer, 'id' | 'name' | 'creditLimit'>
  deudaActual: number
  saldoNuevo: number
}): void {
  const { customer, deudaActual, saldoNuevo } = params
  if (saldoNuevo <= 0) return

  if (customer.id === WALK_IN_CUSTOMER_ID) {
    throw new Error('El cliente de mostrador no tiene crédito. Elige otro medio de pago o selecciona un cliente.')
  }

  if (customer.creditLimit <= 0) {
    throw new Error(`"${customer.name}" no tiene cupo de crédito asignado.`)
  }

  if (deudaActual + saldoNuevo > customer.creditLimit) {
    const disponible = Math.max(0, customer.creditLimit - deudaActual)
    throw new Error(
      `La venta supera el cupo disponible de "${customer.name}". Disponible: $ ${disponible.toLocaleString('es-CO')}.`
    )
  }
}

/** Valida un abono antes de aplicarlo a una factura. */
export function validarAbono(params: {
  invoice: Pick<Invoice, 'status' | 'balance'>
  amount: number
  method: PaymentMethod
}): void {
  const { invoice, amount, method } = params

  if (invoice.status === 'CANCELLED') {
    throw new Error('No puedes abonar a una factura anulada.')
  }
  if (invoice.balance <= 0) {
    throw new Error('Esta factura ya está pagada por completo.')
  }
  if (method === 'CREDIT') {
    throw new Error('Un abono debe pagarse en efectivo, transferencia o tarjeta, no a crédito.')
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('El valor del abono debe ser mayor que 0.')
  }
  if (amount > invoice.balance) {
    throw new Error('El valor del abono no puede superar el saldo pendiente de la factura.')
  }
}

/** Valida si una factura puede anularse según las reglas de la demo (sección 4.3). */
export function validarAnulacion(params: {
  invoice: Pick<Invoice, 'status' | 'payments'>
}): void {
  const { invoice } = params

  if (invoice.status === 'CANCELLED') {
    throw new Error('Esta factura ya fue anulada.')
  }

  if (calcularPagadoReal(invoice.payments) > 0) {
    throw new Error(
      'No puedes anular una factura que ya tiene abonos registrados en esta demo.'
    )
  }
}
