import { describe, it, expect, beforeEach } from 'vitest'
import { generateDemoState } from '@/data/seed/generate-demo-state'
import { escapeCsvCell } from '@/shared/lib/sanitize'
import {
  CATEGORY_LABELS,
  CUSTOMER_SEGMENT_LABELS,
  INVOICE_STATUS_LABELS,
  MOVEMENT_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PRICE_TIER_LABELS,
  STOCK_HEALTH_LABELS,
  USER_ROLE_LABELS,
  calcularMetricasPeriodo,
  calcularResumenAtencion,
  calcularTopProductos,
  calcularVentasMensuales,
} from '@/domain'
import { useAuthStore } from '@/stores/authStore'
import type { Invoice } from '@/data/schema/invoice'

function makeTestInvoice(overrides: Partial<Invoice> & { id: string; issueDate: string; total: number }): Invoice {
  return {
    businessId: 'demo_repuestos_la_muestra',
    createdAt: overrides.issueDate,
    updatedAt: overrides.issueDate,
    number: `FAC-${overrides.id}`,
    customerId: 'cust_01',
    customerName: 'Taller Los Cedros',
    customerDocNumber: '000.000.001-0',
    sellerId: 'usr_seller_01',
    sellerName: 'Vendedor de la demo',
    dueDate: overrides.issueDate,
    items: [
      {
        id: `li_${overrides.id}`,
        productId: 'prod_01',
        sku: 'FIL-NOR-001',
        name: 'Filtro de Aceite Blindado Norvel',
        quantity: 2,
        unitPrice: 40000,
        unitCost: 22000,
        discountPercentage: 0,
        discountAmount: 0,
        taxRate: 0.19,
        taxAmount: Math.round(overrides.total * 0.19 / 1.19),
        subtotal: Math.round(overrides.total / 1.19),
        total: overrides.total,
      },
    ],
    subtotal: Math.round(overrides.total / 1.19),
    totalDiscount: 0,
    taxRate: 0.19,
    taxAmount: overrides.total - Math.round(overrides.total / 1.19),
    payments: [],
    paidAmount: overrides.total,
    balance: 0,
    status: 'PAID',
    isOverdue: false,
    daysOverdue: 0,
    ...overrides,
  }
}

describe('Fase A2 — Dominio de Inicio (F7, F8), etiquetas (F16) y roles', () => {
  const ANCHOR_DATE = '2026-12-17'

  beforeEach(() => {
    useAuthStore.getState().switchRole('ADMIN')
  })

  it('F8: cada período (WEEK, MONTH, QUARTER, YEAR) filtra con precisión sobre facturas reales y excluye anuladas', () => {
    const invoices: Invoice[] = [
      // Dentro de WEEK (últimos 7 días: 2026-12-11 .. 2026-12-17)
      makeTestInvoice({ id: '1', issueDate: '2026-12-17T12:00:00.000Z', total: 100000 }),
      // Anulada dentro de WEEK -> debe excluirse
      makeTestInvoice({ id: '2', issueDate: '2026-12-16T12:00:00.000Z', total: 500000, status: 'CANCELLED' }),
      // En tramo anterior de WEEK (2026-12-04 .. 2026-12-10) -> también dentro de MONTH
      makeTestInvoice({ id: '3', issueDate: '2026-12-08T12:00:00.000Z', total: 80000 }),
      // Dentro de QUARTER (hace 60 días), fuera de MONTH
      makeTestInvoice({ id: '4', issueDate: '2026-10-18T12:00:00.000Z', total: 200000 }),
      // Dentro de YEAR (hace 200 días), fuera de QUARTER
      makeTestInvoice({ id: '5', issueDate: '2026-05-31T12:00:00.000Z', total: 300000 }),
    ]

    const week = calcularMetricasPeriodo(invoices, 'WEEK', ANCHOR_DATE)
    const month = calcularMetricasPeriodo(invoices, 'MONTH', ANCHOR_DATE)
    const quarter = calcularMetricasPeriodo(invoices, 'QUARTER', ANCHOR_DATE)
    const year = calcularMetricasPeriodo(invoices, 'YEAR', ANCHOR_DATE)

    expect(week.currentTotal).toBe(100000)
    expect(week.previousTotal).toBe(80000)
    expect(week.deltaPct).toBe(25) // (100k - 80k) / 80k = +25%

    expect(month.currentTotal).toBe(180000) // 100k + 80k
    expect(quarter.currentTotal).toBe(380000) // 100k + 80k + 200k
    expect(year.currentTotal).toBe(680000) // 100k + 80k + 200k + 300k
    expect(year.previousTotal).toBe(0)
    expect(year.deltaPct).toBeNull() // Sin comparación
  })

  it('F7: devuelve deltaPct null ("Sin comparación") cuando no existen ventas en el tramo anterior', () => {
    const invoices: Invoice[] = [
      makeTestInvoice({ id: 'only', issueDate: '2026-12-15T12:00:00.000Z', total: 250000 }),
    ]
    const metrics = calcularMetricasPeriodo(invoices, 'MONTH', ANCHOR_DATE)
    expect(metrics.currentTotal).toBe(250000)
    expect(metrics.previousTotal).toBe(0)
    expect(metrics.deltaPct).toBeNull()
  })

  it('F7: agrupa ventas mensuales reales de los últimos 6 meses sobre la semilla determinista sin cifras inventadas', () => {
    const state = generateDemoState(ANCHOR_DATE)
    const monthly = calcularVentasMensuales(state.facturas, 6, ANCHOR_DATE)

    expect(monthly).toHaveLength(6)
    expect(monthly.map((m) => m.monthKey)).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ])

    // La suma de los meses presentes debe coincidir exactamente con las facturas no anuladas de esos meses
    const activeInRange = state.facturas.filter(
      (f) => f.status !== 'CANCELLED' && monthly.some((m) => f.issueDate.startsWith(m.monthKey))
    )
    const expectedSum = activeInRange.reduce((s, f) => s + f.total, 0)
    const chartSum = monthly.reduce((s, m) => s + m.total, 0)
    expect(chartSum).toBe(expectedSum)
    expect(chartSum).toBeGreaterThan(0)
  })

  it('F8: top 5 productos más vendidos cambia según el período y respeta el límite de 5', () => {
    const state = generateDemoState(ANCHOR_DATE)
    const topWeek = calcularTopProductos(state.facturas, 'WEEK', 5, ANCHOR_DATE)
    const topYear = calcularTopProductos(state.facturas, 'YEAR', 5, ANCHOR_DATE)

    expect(topYear.length).toBe(5)
    expect(topWeek.length).toBeLessThanOrEqual(5)
    for (let i = 0; i < topYear.length - 1; i++) {
      expect(topYear[i]!.total).toBeGreaterThanOrEqual(topYear[i + 1]!.total)
    }
    const sumWeek = topWeek.reduce((s, p) => s + p.total, 0)
    const sumYear = topYear.reduce((s, p) => s + p.total, 0)
    expect(sumYear).toBeGreaterThan(sumWeek)
  })

  it('Verdad 4: el resumen de atención en Inicio coincide exactamente con las cubetas de Cartera y agotados', () => {
    const state = generateDemoState(ANCHOR_DATE)
    const openReceivables = state.facturas.filter((f) => f.status !== 'CANCELLED' && f.balance > 0)
    const summary = calcularResumenAtencion(state.productos, openReceivables, ANCHOR_DATE)

    expect(summary.openInvoicesCount).toBe(14)
    expect(summary.overdueCount).toBe(5) // 2 (1-30d) + 2 (31-60d) + 1 (>60d)
    expect(summary.dueSoonCount).toBe(3)
    expect(summary.onTrackCount).toBe(6)
    expect(summary.overdueBalance + summary.dueSoonBalance + summary.onTrackBalance).toBe(
      summary.totalReceivablesBalance
    )
    expect(summary.outOfStockCount).toBe(5)
    expect(summary.lowStockCount).toBe(10)
  })

  it('F16: todos los mapas de etiquetas devuelven español legible sin códigos internos crudos', () => {
    expect(CATEGORY_LABELS.HEAVY_MACHINERY).toBe('Maquinaria pesada')
    expect(PRICE_TIER_LABELS.WHOLESALE).toBe('Mayorista')
    expect(INVOICE_STATUS_LABELS.PAID).toBe('Pagada')
    expect(CUSTOMER_SEGMENT_LABELS.WORKSHOP).toBe('Taller')
    expect(STOCK_HEALTH_LABELS.OUT_OF_STOCK).toBe('Agotado')
    expect(PAYMENT_METHOD_LABELS.CREDIT).toBe('Crédito')
    expect(MOVEMENT_TYPE_LABELS.RETURN).toBe('Devolución por anulación')
    expect(USER_ROLE_LABELS.ADMIN).toBe('Administrador')
    expect(USER_ROLE_LABELS.SELLER).toBe('Vendedor')
  })

  it('RBAC: solo existen los roles ADMIN y SELLER y respetan permisos de costos', () => {
    const auth = useAuthStore.getState()
    auth.switchRole('ADMIN')
    expect(useAuthStore.getState().user?.name).toBe('Admin de la demo')
    expect(useAuthStore.getState().hasPermission(['ADMIN'])).toBe(true)
    expect(useAuthStore.getState().hasPermission(['ADMIN', 'SELLER'])).toBe(true)

    auth.switchRole('SELLER')
    expect(useAuthStore.getState().user?.name).toBe('Vendedor de la demo')
    expect(useAuthStore.getState().hasPermission(['ADMIN'])).toBe(false)
    expect(useAuthStore.getState().hasPermission(['SELLER'])).toBe(true)
  })

  it('Seguridad CSV: neutraliza prefijos de fórmulas (=, +, -, @) y escapa comillas dobles', () => {
    expect(escapeCsvCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"')
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"')
    expect(escapeCsvCell('-2+3')).toBe('"\'-2+3"')
    expect(escapeCsvCell('@cmd')).toBe('"\'@cmd"')
    expect(escapeCsvCell('Filtro "Norvel" 10mm')).toBe('"Filtro ""Norvel"" 10mm"')
  })
})
