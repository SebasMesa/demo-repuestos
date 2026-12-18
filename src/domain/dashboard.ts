import type { Invoice } from '@/data/schema/invoice'
import type { Product } from '@/data/schema/product'
import { addCalendarDaysYmd, calcularTotalCartera, diffCalendarDays, toLocalYmd } from './credit'

export type DashboardPeriod = 'WEEK' | 'MONTH' | 'QUARTER' | 'YEAR'

export const PERIOD_DAYS: Record<DashboardPeriod, number> = {
  WEEK: 7,
  MONTH: 30,
  QUARTER: 90,
  YEAR: 365,
}

export const PERIOD_LABELS: Record<DashboardPeriod, string> = {
  WEEK: 'Semana',
  MONTH: 'Mes',
  QUARTER: 'Trimestre',
  YEAR: 'Año',
}

export interface PeriodSalesComparison {
  period: DashboardPeriod
  currentTotal: number
  currentSubtotal: number
  currentCost: number
  currentGrossProfit: number
  currentMarginPct: number
  currentInvoiceCount: number
  previousTotal: number
  previousInvoiceCount: number
  /** Variación porcentual frente al tramo anterior, o null si no existe base previa ("Sin comparación"). */
  deltaPct: number | null
}

export interface MonthlySalesPoint {
  monthKey: string
  label: string
  fullLabel: string
  total: number
  invoiceCount: number
}

export interface TopSellingProduct {
  productId: string
  sku: string
  name: string
  units: number
  total: number
}

export interface DashboardAttentionSummary {
  overdueCount: number
  overdueBalance: number
  dueSoonCount: number
  dueSoonBalance: number
  onTrackCount: number
  onTrackBalance: number
  totalReceivablesBalance: number
  openInvoicesCount: number
  outOfStockCount: number
  lowStockCount: number
}

const MONTH_SHORT_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const

const MONTH_FULL_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const

function invoiceYmd(inv: Pick<Invoice, 'issueDate'>): string {
  return inv.issueDate.slice(0, 10)
}

function isInWindow(ymd: string, startYmd: string, endYmd: string): boolean {
  return ymd >= startYmd && ymd <= endYmd
}

/**
 * Calcula ventas, costo, utilidad y comparación contra el tramo inmediatamente anterior
 * de igual duración (F7 y F8). Si el tramo anterior no tiene ventas (> 0), retorna deltaPct = null.
 */
export function calcularMetricasPeriodo(
  invoices: ReadonlyArray<Invoice>,
  period: DashboardPeriod,
  hoyYmd: string = toLocalYmd()
): PeriodSalesComparison {
  const days = PERIOD_DAYS[period]
  const currentStart = addCalendarDaysYmd(hoyYmd, -(days - 1))
  const previousEnd = addCalendarDaysYmd(currentStart, -1)
  const previousStart = addCalendarDaysYmd(previousEnd, -(days - 1))

  let currentTotal = 0
  let currentSubtotal = 0
  let currentCost = 0
  let currentInvoiceCount = 0
  let previousTotal = 0
  let previousInvoiceCount = 0

  for (const inv of invoices) {
    if (inv.status === 'CANCELLED') continue
    const ymd = invoiceYmd(inv)

    if (isInWindow(ymd, currentStart, hoyYmd)) {
      currentTotal += inv.total
      currentSubtotal += inv.subtotal
      currentInvoiceCount += 1
      for (const item of inv.items) {
        currentCost += item.quantity * (item.unitCost || 0)
      }
    } else if (isInWindow(ymd, previousStart, previousEnd)) {
      previousTotal += inv.total
      previousInvoiceCount += 1
    }
  }

  const currentGrossProfit = Math.max(0, currentSubtotal - currentCost)
  const currentMarginPct =
    currentSubtotal > 0 ? Math.round((currentGrossProfit / currentSubtotal) * 1000) / 10 : 0
  const deltaPct =
    previousTotal > 0
      ? Math.round(((currentTotal - previousTotal) / previousTotal) * 1000) / 10
      : null

  return {
    period,
    currentTotal,
    currentSubtotal,
    currentCost,
    currentGrossProfit,
    currentMarginPct,
    currentInvoiceCount,
    previousTotal,
    previousInvoiceCount,
    deltaPct,
  }
}

/**
 * Agrupa las facturas activas en los últimos `monthsCount` meses calendario hasta `hoyYmd`.
 * Cero cifras quemadas: todo sale de las facturas reales (F7).
 */
export function calcularVentasMensuales(
  invoices: ReadonlyArray<Invoice>,
  monthsCount = 6,
  hoyYmd: string = toLocalYmd()
): MonthlySalesPoint[] {
  const [anchorYearStr, anchorMonthStr] = hoyYmd.slice(0, 7).split('-')
  const anchorYear = Number(anchorYearStr)
  const anchorMonthIndex = Number(anchorMonthStr) - 1

  const buckets = new Map<string, MonthlySalesPoint>()
  const orderedKeys: string[] = []

  for (let offset = monthsCount - 1; offset >= 0; offset--) {
    const d = new Date(Date.UTC(anchorYear, anchorMonthIndex - offset, 1))
    const year = d.getUTCFullYear()
    const monthIndex = d.getUTCMonth()
    const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`
    orderedKeys.push(monthKey)
    buckets.set(monthKey, {
      monthKey,
      label: MONTH_SHORT_ES[monthIndex]!,
      fullLabel: `${MONTH_FULL_ES[monthIndex]!} ${year}`,
      total: 0,
      invoiceCount: 0,
    })
  }

  for (const inv of invoices) {
    if (inv.status === 'CANCELLED') continue
    const key = inv.issueDate.slice(0, 7)
    const bucket = buckets.get(key)
    if (bucket) {
      bucket.total += inv.total
      bucket.invoiceCount += 1
    }
  }

  return orderedKeys.map((k) => buckets.get(k)!)
}

/**
 * Retorna los `limit` productos más vendidos dentro del período seleccionado (F8).
 */
export function calcularTopProductos(
  invoices: ReadonlyArray<Invoice>,
  period: DashboardPeriod,
  limit = 5,
  hoyYmd: string = toLocalYmd()
): TopSellingProduct[] {
  const days = PERIOD_DAYS[period]
  const currentStart = addCalendarDaysYmd(hoyYmd, -(days - 1))

  const byProduct = new Map<string, TopSellingProduct>()

  for (const inv of invoices) {
    if (inv.status === 'CANCELLED') continue
    const ymd = invoiceYmd(inv)
    if (!isInWindow(ymd, currentStart, hoyYmd)) continue

    for (const item of inv.items) {
      const existing = byProduct.get(item.productId)
      if (existing) {
        existing.units += item.quantity
        existing.total += item.total
      } else {
        byProduct.set(item.productId, {
          productId: item.productId,
          sku: item.sku,
          name: item.name,
          units: item.quantity,
          total: item.total,
        })
      }
    }
  }

  return Array.from(byProduct.values())
    .sort((a, b) => b.total - a.total || b.units - a.units || a.sku.localeCompare(b.sku))
    .slice(0, limit)
}

/**
 * Calcula los bloques de atención prioritaria en Inicio usando exactamente las mismas
 * reglas de vencimiento que Cartera y la fuente única de cartera total (Verdad 4).
 */
export function calcularResumenAtencion(
  products: ReadonlyArray<Product>,
  receivables: ReadonlyArray<Invoice>,
  hoyYmd: string = toLocalYmd()
): DashboardAttentionSummary {
  let overdueCount = 0
  let overdueBalance = 0
  let dueSoonCount = 0
  let dueSoonBalance = 0
  let onTrackCount = 0
  let onTrackBalance = 0

  for (const inv of receivables) {
    if (inv.status === 'CANCELLED' || inv.balance <= 0) continue
    const daysRemaining = diffCalendarDays(hoyYmd, inv.dueDate.slice(0, 10))
    if (daysRemaining < 0) {
      overdueCount += 1
      overdueBalance += inv.balance
    } else if (daysRemaining <= 7) {
      dueSoonCount += 1
      dueSoonBalance += inv.balance
    } else {
      onTrackCount += 1
      onTrackBalance += inv.balance
    }
  }

  const outOfStockCount = products.filter((p) => p.currentStock <= 0).length
  const lowStockCount = products.filter((p) => p.currentStock > 0 && p.currentStock <= p.minStock).length

  return {
    overdueCount,
    overdueBalance,
    dueSoonCount,
    dueSoonBalance,
    onTrackCount,
    onTrackBalance,
    totalReceivablesBalance: calcularTotalCartera(receivables),
    openInvoicesCount: overdueCount + dueSoonCount + onTrackCount,
    outOfStockCount,
    lowStockCount,
  }
}
