import { useState, useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { PageHeader } from '@/shared/components/layout/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card'
import { useInvoices, useReceivables } from '@/features/billing/hooks/useInvoices'
import { useProducts } from '@/features/inventory/hooks/useProducts'
import { useAuthStore } from '@/stores/authStore'
import { formatCOP } from '@/shared/lib/currency'
import { cn } from '@/shared/lib/utils'
import {
  PERIOD_LABELS,
  calcularMetricasPeriodo,
  calcularResumenAtencion,
  calcularTopProductos,
  calcularVentasMensuales,
  type DashboardPeriod,
} from '@/domain'
import { MonthlySalesChart } from './MonthlySalesChart'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Clock,
  CreditCard,
  PackageX,
  Percent,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react'

const PERIOD_KEYS: ReadonlyArray<DashboardPeriod> = ['WEEK', 'MONTH', 'QUARTER', 'YEAR']

export function DashboardPage() {
  const { user } = useAuthStore()
  const isAdmin = user?.role === 'ADMIN'

  const [period, setPeriod] = useState<DashboardPeriod>('MONTH')

  const { data: invoices = [], isLoading: isLoadingInvoices } = useInvoices()
  const { data: products = [], isLoading: isLoadingProducts } = useProducts()
  const { data: receivables = [] } = useReceivables()

  const attention = useMemo(
    () => calcularResumenAtencion(products, receivables),
    [products, receivables]
  )

  const periodMetrics = useMemo(
    () => calcularMetricasPeriodo(invoices, period),
    [invoices, period]
  )

  const monthlySales = useMemo(() => calcularVentasMensuales(invoices, 6), [invoices])

  const topProducts = useMemo(
    () => calcularTopProductos(invoices, period, 5),
    [invoices, period]
  )

  const inventoryValuation = useMemo(
    () => products.reduce((sum, p) => sum + p.currentStock * p.averageCost, 0),
    [products]
  )

  const availableProductsCount = useMemo(
    () => products.filter((p) => p.currentStock > 0).length,
    [products]
  )

  const maxTopProductTotal = topProducts[0]?.total || 1

  return (
    <div className="space-y-5 min-w-0">
      {/* Encabezado y selector real de período (F8) */}
      <PageHeader
        title="Inicio"
        subtitle="Resumen del almacén: alertas del día, ventas y productos con más salida."
        actions={
          <div
            role="group"
            aria-label="Filtrar ventas por período"
            className="grid grid-cols-4 sm:inline-flex items-center gap-1 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] p-0.5 w-full sm:w-auto"
          >
            {PERIOD_KEYS.map((key) => {
              const active = period === key
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPeriod(key)}
                  className={cn(
                    'min-h-[38px] md:min-h-[34px] px-2.5 sm:px-3 rounded-[5px] text-[13px] font-medium whitespace-nowrap cursor-pointer',
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                  )}
                >
                  {PERIOD_LABELS[key]}
                </button>
              )
            })}
          </div>
        }
      />

      {/* 1. Primero lo que pide atención hoy (enlazado a cada lista filtrada, sección 7.2) */}
      <section aria-labelledby="atencion-hoy-title" className="space-y-2.5">
        <h2
          id="atencion-hoy-title"
          className="text-[14px] font-semibold text-[var(--ink)]"
        >
          Requiere atención hoy
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Link
            to="/cartera"
            search={{ filtro: 'OVERDUE' }}
            className="group block rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-3.5 md:p-4 hover:border-[var(--bad)]/60 min-w-0"
          >
            <div className="flex items-start justify-between gap-2 min-w-0">
              <div className="space-y-1 min-w-0">
                <p className="text-[13px] font-medium text-[var(--ink-2)] flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-[var(--bad)] shrink-0" aria-hidden="true" />
                  <span>Cartera vencida</span>
                </p>
                <p className="text-[20px] font-semibold tabular-nums text-[var(--bad)] leading-tight tracking-[-0.015em]">
                  {formatCOP(attention.overdueBalance)}
                </p>
                <p className="text-[13px] text-[var(--ink-2)] tabular-nums">
                  {attention.overdueCount}{' '}
                  {attention.overdueCount === 1 ? 'factura en mora' : 'facturas en mora'}
                </p>
              </div>
              <ArrowRight
                className="h-4 w-4 text-[var(--ink-2)] group-hover:text-[var(--ink)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
            </div>
          </Link>

          <Link
            to="/cartera"
            search={{ filtro: 'DUE_SOON' }}
            className="group block rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-3.5 md:p-4 hover:border-[var(--warn)]/60 min-w-0"
          >
            <div className="flex items-start justify-between gap-2 min-w-0">
              <div className="space-y-1 min-w-0">
                <p className="text-[13px] font-medium text-[var(--ink-2)] flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[var(--warn)] shrink-0" aria-hidden="true" />
                  <span>Por vencer esta semana</span>
                </p>
                <p className="text-[20px] font-semibold tabular-nums text-[var(--warn)] leading-tight tracking-[-0.015em]">
                  {formatCOP(attention.dueSoonBalance)}
                </p>
                <p className="text-[13px] text-[var(--ink-2)] tabular-nums">
                  {attention.dueSoonCount}{' '}
                  {attention.dueSoonCount === 1
                    ? 'factura vence en 0 a 7 días'
                    : 'facturas vencen en 0 a 7 días'}
                </p>
              </div>
              <ArrowRight
                className="h-4 w-4 text-[var(--ink-2)] group-hover:text-[var(--ink)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
            </div>
          </Link>

          <Link
            to="/inventario"
            search={{ estado: 'OUT_OF_STOCK' }}
            className="group block rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-3.5 md:p-4 hover:border-[var(--accent)]/60 min-w-0"
          >
            <div className="flex items-start justify-between gap-2 min-w-0">
              <div className="space-y-1 min-w-0">
                <p className="text-[13px] font-medium text-[var(--ink-2)] flex items-center gap-1.5">
                  <PackageX className="h-4 w-4 text-[var(--bad)] shrink-0" aria-hidden="true" />
                  <span>Productos agotados</span>
                </p>
                <p className="text-[20px] font-semibold tabular-nums text-[var(--ink)] leading-tight tracking-[-0.015em]">
                  {isLoadingProducts ? '...' : `${attention.outOfStockCount} referencias`}
                </p>
                <p className="text-[13px] text-[var(--ink-2)] tabular-nums">
                  Además {attention.lowStockCount} en nivel bajo
                </p>
              </div>
              <ArrowRight
                className="h-4 w-4 text-[var(--ink-2)] group-hover:text-[var(--ink)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
            </div>
          </Link>
        </div>
      </section>

      {/* 2. Ventas del período y resumen clave */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-3">
        {/* Ventas del período (F7 + F8) */}
        <Card className="min-w-0">
          <CardContent className="p-3.5 md:p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[var(--ink-2)] truncate">
                Ventas ({PERIOD_LABELS[period]})
              </span>
              <TrendingUp className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
            </div>
            <p className="text-[17px] sm:text-[21px] font-semibold tabular-nums text-[var(--ink)] leading-tight tracking-[-0.015em]">
              {isLoadingInvoices ? '...' : formatCOP(periodMetrics.currentTotal)}
            </p>
            <div className="text-[13px]">
              {periodMetrics.deltaPct === null ? (
                <span className="text-[var(--ink-2)]">Sin comparación</span>
              ) : periodMetrics.deltaPct >= 0 ? (
                <span className="inline-flex items-center gap-0.5 text-[var(--ok)] font-medium tabular-nums">
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  +{periodMetrics.deltaPct.toFixed(1).replace('.', ',')}% vs. anterior
                </span>
              ) : (
                <span className="inline-flex items-center gap-0.5 text-[var(--bad)] font-medium tabular-nums">
                  <ArrowDownRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {periodMetrics.deltaPct.toFixed(1).replace('.', ',')}% vs. anterior
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Margen bruto solo para Admin; facturas del período para Vendedor */}
        {isAdmin ? (
          <Card className="min-w-0">
            <CardContent className="p-3.5 md:p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--ink-2)] truncate">
                  Margen bruto ({PERIOD_LABELS[period]})
                </span>
                <Percent className="h-4 w-4 text-[var(--ok)] shrink-0" aria-hidden="true" />
              </div>
              <p className="text-[17px] sm:text-[21px] font-semibold tabular-nums text-[var(--ok)] leading-tight tracking-[-0.015em]">
                {formatCOP(periodMetrics.currentGrossProfit)}
              </p>
              <p className="text-[13px] text-[var(--ink-2)] tabular-nums">
                {periodMetrics.currentMarginPct.toFixed(1).replace('.', ',')}% sobre base
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card className="min-w-0">
            <CardContent className="p-3.5 md:p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--ink-2)] truncate">
                  Facturas ({PERIOD_LABELS[period]})
                </span>
                <ShoppingCart className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
              </div>
              <p className="text-[17px] sm:text-[21px] font-semibold tabular-nums text-[var(--ink)] leading-tight tracking-[-0.015em]">
                {periodMetrics.currentInvoiceCount}
              </p>
              <p className="text-[13px] text-[var(--ink-2)]">Ventas activas</p>
            </CardContent>
          </Card>
        )}

        {/* Valoración inventario solo Admin; disponibilidad para Vendedor */}
        {isAdmin ? (
          <Card className="min-w-0">
            <CardContent className="p-3.5 md:p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--ink-2)] truncate">
                  Valor de inventario
                </span>
                <Wallet className="h-4 w-4 text-[var(--ink-2)] shrink-0" aria-hidden="true" />
              </div>
              <p className="text-[17px] sm:text-[21px] font-semibold tabular-nums text-[var(--ink)] leading-tight tracking-[-0.015em]">
                {isLoadingProducts ? '...' : formatCOP(inventoryValuation)}
              </p>
              <p className="text-[13px] text-[var(--ink-2)] tabular-nums">
                {products.length} referencias
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card className="min-w-0">
            <CardContent className="p-3.5 md:p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--ink-2)] truncate">
                  Catálogo disponible
                </span>
                <Boxes className="h-4 w-4 text-[var(--ink-2)] shrink-0" aria-hidden="true" />
              </div>
              <p className="text-[17px] sm:text-[21px] font-semibold tabular-nums text-[var(--ink)] leading-tight tracking-[-0.015em]">
                {isLoadingProducts ? '...' : `${availableProductsCount} / ${products.length}`}
              </p>
              <p className="text-[13px] text-[var(--ink-2)]">Con existencias</p>
            </CardContent>
          </Card>
        )}

        {/* Cartera total por cobrar (Verdad 4: exactamente igual a Cartera) */}
        <Link to="/cartera" className="block group min-w-0">
          <Card className="h-full group-hover:border-[var(--accent)]/60 min-w-0">
            <CardContent className="p-3.5 md:p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--ink-2)] truncate">
                  Cartera por cobrar
                </span>
                <CreditCard className="h-4 w-4 text-[var(--warn)] shrink-0" aria-hidden="true" />
              </div>
              <p className="text-[17px] sm:text-[21px] font-semibold tabular-nums text-[var(--warn)] leading-tight tracking-[-0.015em]">
                {formatCOP(attention.totalReceivablesBalance)}
              </p>
              <p className="text-[13px] text-[var(--ink-2)] tabular-nums">
                {attention.openInvoicesCount}{' '}
                {attention.openInvoicesCount === 1 ? 'factura abierta' : 'facturas abiertas'}
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* 3. Una sola gráfica de ventas por mes + 4. Los cinco productos más vendidos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-5 items-start">
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader className="p-4 pb-2 flex flex-row items-start justify-between gap-3 space-y-0">
            <div className="min-w-0">
              <CardTitle>Ventas por mes</CardTitle>
              <p className="text-[13px] text-[var(--ink-2)] mt-0.5">
                Últimos 6 meses en pesos colombianos
              </p>
            </div>
            <Link
              to="/facturas"
              className="text-[13px] font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1 shrink-0 min-h-[36px]"
            >
              Ver facturas
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <MonthlySalesChart data={monthlySales} isLoading={isLoadingInvoices} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 min-w-0">
          <CardHeader className="p-4 pb-3 flex flex-row items-start justify-between gap-3 space-y-0 border-b border-[var(--line)]">
            <div className="min-w-0">
              <CardTitle>Más vendidos</CardTitle>
              <p className="text-[13px] text-[var(--ink-2)] mt-0.5">
                Top 5 · {PERIOD_LABELS[period]}
              </p>
            </div>
            <Link
              to="/inventario"
              className="text-[13px] font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1 shrink-0 min-h-[36px]"
            >
              Ver inventario
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent className="p-4">
            {topProducts.length === 0 ? (
              <p className="text-[14px] text-[var(--ink-2)] text-center py-8">
                No hay ventas registradas en este período.
              </p>
            ) : (
              <ol className="space-y-3">
                {topProducts.map((item, idx) => {
                  const pct = Math.max(8, Math.round((item.total / maxTopProductTotal) * 100))
                  return (
                    <li key={item.productId}>
                      <Link
                        to="/inventario"
                        search={{ q: item.sku }}
                        className="block rounded-[6px] p-2 -mx-2 hover:bg-[var(--surface-2)]/70 space-y-1.5 min-w-0"
                      >
                        <div className="flex items-start justify-between gap-3 text-[13px] min-w-0">
                          <div className="min-w-0 flex-1">
                            <span className="font-mono text-[13px] text-[var(--ink-2)] block truncate">
                              {idx + 1}. {item.sku}
                            </span>
                            <p className="text-[14px] font-medium text-[var(--ink)] truncate">
                              {item.name}
                            </p>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <p className="text-[14px] font-semibold text-[var(--ink)]">
                              {formatCOP(item.total)}
                            </p>
                            <p className="text-[13px] text-[var(--ink-2)]">
                              {item.units} {item.units === 1 ? 'unidad' : 'unidades'}
                            </p>
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[var(--surface-2)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--accent)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </Link>
                    </li>
                  )
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
