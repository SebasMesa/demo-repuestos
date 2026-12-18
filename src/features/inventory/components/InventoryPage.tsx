import { useState, useMemo } from 'react'
import { inventoryRoute } from '@/app/router'
import { PageHeader } from '@/shared/components/layout/PageHeader'
import { Badge } from '@/shared/components/ui/badge'
import { InventoryTable } from './InventoryTable'
import { ProductDetailDrawer } from './ProductDetailDrawer'
import { StockAdjustmentModal } from './StockAdjustmentModal'
import { KardexHistoryModal } from './KardexHistoryModal'
import { ProductFormDialog } from './ProductFormDialog'
import { useProducts } from '../hooks/useProducts'
import { useAuthStore } from '@/stores/authStore'
import { formatCOP } from '@/shared/lib/currency'
import { cn } from '@/shared/lib/utils'
import type { Product, StockHealthStatus } from '@/data/schema/product'

type InventoryStatusFilter = StockHealthStatus | 'ALL'

export function InventoryPage() {
  const search = inventoryRoute.useSearch()
  const { data: products = [], isLoading } = useProducts()
  const isAdmin = useAuthStore((s) => s.user?.role === 'ADMIN')

  // Sincronización con URL (?estado= y ?q=) sin useEffect en cascada
  const searchKey = `${search.estado ?? 'ALL'}::${search.q ?? ''}`
  const [prevSearchKey, setPrevSearchKey] = useState(searchKey)
  const [statusFilter, setStatusFilter] = useState<InventoryStatusFilter>(
    (search.estado as InventoryStatusFilter | undefined) ?? 'ALL'
  )

  if (prevSearchKey !== searchKey) {
    setPrevSearchKey(searchKey)
    setStatusFilter((search.estado as InventoryStatusFilter | undefined) ?? 'ALL')
  }

  // Guardamos solo IDs para que los modales siempre lean la versión más reciente del producto
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null)
  const [adjustingProductId, setAdjustingProductId] = useState<string | null>(null)
  const [kardexProductId, setKardexProductId] = useState<string | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  )
  const adjustingProduct = useMemo(
    () => products.find((p) => p.id === adjustingProductId) ?? null,
    [products, adjustingProductId]
  )
  const kardexProduct = useMemo(
    () => products.find((p) => p.id === kardexProductId) ?? null,
    [products, kardexProductId]
  )

  const totalProducts = products.length
  const outOfStockCount = products.filter((p) => p.currentStock === 0).length
  const lowStockCount = products.filter(
    (p) => p.currentStock > 0 && p.currentStock <= p.minStock
  ).length
  const healthyCount = totalProducts - lowStockCount - outOfStockCount
  const totalInventoryValue = products.reduce((sum, p) => sum + p.currentStock * p.averageCost, 0)
  const totalUnits = products.reduce((sum, p) => sum + p.currentStock, 0)

  const handleSelectProduct = (prod: Product) => setSelectedProductId(prod.id)
  const handleOpenAdjustment = (prod: Product) => setAdjustingProductId(prod.id)
  const handleOpenKardex = (prod: Product) => setKardexProductId(prod.id)

  const summaryCards: ReadonlyArray<{
    key: InventoryStatusFilter
    label: string
    value: string
    detail: string
    tone: 'neutral' | 'ok' | 'warn' | 'bad'
  }> = [
    {
      key: 'ALL',
      label: isAdmin ? 'Valor en bodega' : 'Unidades en bodega',
      value: isAdmin ? formatCOP(totalInventoryValue) : `${totalUnits.toLocaleString('es-CO')} uds`,
      detail: `${totalProducts} referencias`,
      tone: 'neutral',
    },
    {
      key: 'HEALTHY',
      label: 'Disponibles',
      value: `${healthyCount}`,
      detail: healthyCount === 1 ? 'referencia con stock' : 'referencias con stock',
      tone: 'ok',
    },
    {
      key: 'LOW',
      label: 'Nivel bajo',
      value: `${lowStockCount}`,
      detail: 'por debajo del mínimo',
      tone: 'warn',
    },
    {
      key: 'OUT_OF_STOCK',
      label: 'Agotados',
      value: `${outOfStockCount}`,
      detail: 'sin unidades en bodega',
      tone: 'bad',
    },
  ]

  return (
    <div className="space-y-4 md:space-y-5 min-w-0">
      <PageHeader
        title="Inventario"
        subtitle="Existencias, ubicación en bodega, precios y movimientos."
        badge={
          <Badge variant="outline" className="tabular-nums">
            {totalProducts} referencias
          </Badge>
        }
      />

      {/* Resumen interactivo de inventario: tocar cada tarjeta filtra la lista */}
      <div
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-3"
        role="group"
        aria-label="Filtrar inventario por estado de existencias"
      >
        {summaryCards.map((card) => {
          const active = statusFilter === card.key
          const valueColor =
            card.tone === 'ok'
              ? 'text-[var(--ok)]'
              : card.tone === 'warn'
              ? 'text-[var(--warn)]'
              : card.tone === 'bad'
              ? 'text-[var(--bad)]'
              : 'text-[var(--ink)]'

          const activeClasses =
            card.tone === 'ok'
              ? 'border-[var(--ok)] bg-[var(--ok-bg)]/45'
              : card.tone === 'warn'
              ? 'border-[var(--warn)] bg-[var(--warn-bg)]/55'
              : card.tone === 'bad'
              ? 'border-[var(--bad)] bg-[var(--bad-bg)]/55'
              : 'border-[var(--accent)] bg-[var(--accent-soft)]/55'

          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setStatusFilter(card.key)}
              aria-pressed={active}
              className={cn(
                'text-left rounded-[10px] border bg-[var(--surface)] p-3 md:p-4 min-h-[78px] md:min-h-[88px] flex flex-col justify-between gap-1 cursor-pointer min-w-0',
                active ? activeClasses : 'border-[var(--line)] hover:border-[var(--ink-2)]/50'
              )}
            >
              <span className="text-[13px] font-medium text-[var(--ink-2)] truncate">
                {card.label}
              </span>
              <span
                className={cn(
                  'text-[17px] sm:text-[20px] font-semibold tabular-nums leading-tight tracking-[-0.015em] truncate',
                  valueColor
                )}
              >
                {card.value}
              </span>
              <span className="text-[13px] text-[var(--ink-2)] truncate">{card.detail}</span>
            </button>
          )
        })}
      </div>

      {/* Lista móvil de 2 líneas (< 900 px) / Tabla completa (>= 900 px) */}
      <InventoryTable
        key={search.q ?? ''}
        products={products}
        isLoading={isLoading}
        selectedStatus={statusFilter}
        onStatusChange={setStatusFilter}
        initialQuery={search.q ?? ''}
        onSelectProduct={handleSelectProduct}
        onOpenAdjustment={handleOpenAdjustment}
        onOpenKardex={handleOpenKardex}
        onOpenCreate={() => setIsCreateOpen(true)}
      />

      {/* Ficha de producto */}
      <ProductDetailDrawer
        product={selectedProduct}
        open={Boolean(selectedProduct)}
        onClose={() => setSelectedProductId(null)}
        onOpenAdjustment={(p) => {
          setSelectedProductId(null)
          handleOpenAdjustment(p)
        }}
        onOpenKardex={(p) => {
          setSelectedProductId(null)
          handleOpenKardex(p)
        }}
      />

      {/* Ajuste manual de existencias */}
      <StockAdjustmentModal
        product={adjustingProduct}
        open={Boolean(adjustingProduct)}
        onClose={() => setAdjustingProductId(null)}
      />

      {/* Historial de movimientos */}
      <KardexHistoryModal
        product={kardexProduct}
        open={Boolean(kardexProduct)}
        onClose={() => setKardexProductId(null)}
      />

      {/* Crear repuesto */}
      <ProductFormDialog open={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
    </div>
  )
}
