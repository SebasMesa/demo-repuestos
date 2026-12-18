import { useState, useEffect, useMemo, useId } from 'react'
import { PageHeader } from '@/shared/components/layout/PageHeader'
import { Card, CardContent } from '@/shared/components/ui/card'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Badge } from '@/shared/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/shared/components/ui/dialog'
import { StockHealthBadge } from '@/features/inventory/components/StockHealthBadge'
import { PhysicalLocationBadge } from '@/features/inventory/components/PhysicalLocationBadge'
import { ProductCategoryIcon } from '@/shared/components/ProductCategoryIcon'
import { QuickCustomerModal } from './QuickCustomerModal'
import { PaymentModal } from './PaymentModal'
import { useProducts } from '@/features/inventory/hooks/useProducts'
import { useCustomers } from '@/features/customers/hooks/useCustomers'
import { usePosCartStore } from '@/stores/posCartStore'
import { formatCOP } from '@/shared/lib/currency'
import { formatDateTime } from '@/shared/lib/dates'
import {
  CATEGORY_LABELS,
  PRICE_TIER_LABELS,
  WALK_IN_CUSTOMER_ID,
  calcularVenta,
  productoEsCompatibleConVehiculo,
  obtenerSustitutosDisponibles,
} from '@/domain'
import type { Product, TechnicalCategory } from '@/data/schema/product'
import { cn } from '@/shared/lib/utils'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import {
  Search,
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  UserCheck,
  UserPlus,
  Car,
  PauseCircle,
  PlayCircle,
  CreditCard,
  Percent,
  X,
  RotateCcw,
  ChevronUp,
  ChevronDown,
} from 'lucide-react'
import { toast } from 'sonner'

const CATEGORIES: { label: string; value: TechnicalCategory | 'ALL' }[] = [
  { label: 'Todos', value: 'ALL' },
  ...(Object.entries(CATEGORY_LABELS) as Array<[TechnicalCategory, string]>).map(
    ([value, label]) => ({ label, value })
  ),
]

export function PosPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<TechnicalCategory | 'ALL'>('ALL')
  const [filterByVehicle, setFilterByVehicle] = useState(false)
  const [showQuickCustomer, setShowQuickCustomer] = useState(false)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [showMobileCartSheet, setShowMobileCartSheet] = useState(false)
  const [showParkedModal, setShowParkedModal] = useState(false)
  const [holdNotes, setHoldNotes] = useState('')
  const [showHoldNotesDialog, setShowHoldNotesDialog] = useState(false)

  const globalDiscountId = useId()
  const holdNotesId = useId()
  const isDesktopPos = useMediaQuery('(min-width: 1024px)')

  useEffect(() => {
    if (!showMobileCartSheet || isDesktopPos) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMobileCartSheet(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showMobileCartSheet, isDesktopPos])

  const { data: products = [], isLoading: isLoadingProducts } = useProducts()
  const { data: customers = [] } = useCustomers()

  const {
    items,
    selectedCustomer,
    selectedMachineryPlate,
    globalDiscountPct,
    parkedSales,
    addItem,
    updateQuantity,
    updateDiscount,
    removeItem,
    clearCart,
    setSelectedCustomer,
    setSelectedMachineryPlate,
    setGlobalDiscountPct,
    parkCurrentSale,
    resumeParkedSale,
    removeParkedSale,
    getSubtotal,
    getTotalDiscount,
    getTaxAmount,
    getTotal,
    getTotalUnits,
  } = usePosCartStore()

  // Cálculo unificado por línea desde src/domain/pricing.ts
  const cartCalculation = useMemo(() => {
    if (items.length === 0) return null
    return calcularVenta(
      items.map((it) => ({
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        discountPercentage: it.discountPct,
      })),
      globalDiscountPct
    )
  }, [items, globalDiscountPct])

  const cartQtyByProductId = useMemo(() => {
    const map = new Map<string, number>()
    for (const it of items) {
      map.set(it.product.id, it.quantity)
    }
    return map
  }, [items])

  const selectedVehicle = useMemo(() => {
    if (!selectedCustomer || !selectedMachineryPlate) return null
    return (
      selectedCustomer.fleet.find((v) => v.licensePlate === selectedMachineryPlate) ?? null
    )
  }, [selectedCustomer, selectedMachineryPlate])

  const effectiveFilterByVehicle = Boolean(selectedVehicle && filterByVehicle)

  const vehicleCompatibleCount = useMemo(() => {
    if (!selectedVehicle) return 0
    return products.filter((p) => productoEsCompatibleConVehiculo(p, selectedVehicle)).length
  }, [products, selectedVehicle])

  const filteredProducts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    return products.filter((p) => {
      if (effectiveFilterByVehicle && selectedVehicle) {
        if (!productoEsCompatibleConVehiculo(p, selectedVehicle)) return false
      }
      const matchesCat = selectedCategory === 'ALL' || p.category === selectedCategory
      const matchesSearch =
        !q ||
        p.technicalName.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.oemCode.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.compatibleModels.some((m) => m.toLowerCase().includes(q))

      return matchesCat && matchesSearch
    })
  }, [products, selectedCategory, searchQuery, effectiveFilterByVehicle, selectedVehicle])

  const handleAddProduct = (prod: Product) => {
    if (prod.currentStock <= 0) {
      toast.error(`"${prod.technicalName}" está agotado.`)
      return
    }
    const currentInCart = cartQtyByProductId.get(prod.id) ?? 0
    if (currentInCart >= prod.currentStock) {
      toast.error(
        `Solo quedan ${prod.currentStock} unidades. Baja la cantidad para seguir.`
      )
      return
    }
    addItem(prod, 1)
  }

  const handleQuantityChange = (prod: Product, nextQty: number) => {
    if (nextQty > prod.currentStock) {
      toast.error(
        `Solo quedan ${prod.currentStock} unidades. Baja la cantidad para seguir.`
      )
      updateQuantity(prod.id, prod.currentStock)
      return
    }
    updateQuantity(prod.id, nextQty)
  }

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      const q = searchQuery.trim().toLowerCase()
      if (!q) return

      const exactMatch = products.find(
        (p) => p.sku.toLowerCase() === q || p.oemCode.toLowerCase() === q
      )

      if (exactMatch) {
        handleAddProduct(exactMatch)
        if (exactMatch.currentStock > 0) {
          toast.success(`+1 ${exactMatch.sku} en la cuenta`)
          setSearchQuery('')
        }
      } else if (filteredProducts.length === 1 && filteredProducts[0]) {
        const prod = filteredProducts[0]
        handleAddProduct(prod)
        if (prod.currentStock > 0) {
          toast.success(`+1 ${prod.sku} en la cuenta`)
          setSearchQuery('')
        }
      }
    }
  }

  // Atajos F2, F8, F9 y Escape para hoja móvil
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showMobileCartSheet) {
        setShowMobileCartSheet(false)
        return
      }
      if (e.key === 'F2') {
        e.preventDefault()
        if (items.length > 0) {
          setShowMobileCartSheet(false)
          setShowPaymentModal(true)
        } else {
          toast.info('Agrega productos a la cuenta antes de cobrar.')
        }
      } else if (e.key === 'F8') {
        e.preventDefault()
        if (items.length > 0) {
          clearCart()
          toast.info('Cuenta limpiada.')
        }
      } else if (e.key === 'F9') {
        e.preventDefault()
        if (items.length > 0) {
          setShowHoldNotesDialog(true)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [items.length, clearCart, showMobileCartSheet])

  const handleConfirmParkSale = () => {
    const success = parkCurrentSale(holdNotes || undefined)
    if (success) {
      toast.success('Venta guardada en espera.')
      setHoldNotes('')
      setShowHoldNotesDialog(false)
      setShowMobileCartSheet(false)
    }
  }

  const totalUnits = getTotalUnits()
  const totalAmount = getTotal()
  const subtotalAmount = getSubtotal()
  const totalDiscountAmount = getTotalDiscount()
  const taxAmount = getTaxAmount()

  const accountPanelContent = (
    <div className="flex flex-col flex-1 min-h-0 min-w-0">
      {/* Selector de cliente y vehículo (F20: sin desbordes de 320 a 1920 px) */}
      <div className="px-3.5 py-3 border-b border-[var(--line)] bg-[var(--bg)]/45 space-y-2 shrink-0 min-w-0">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 text-[14px] font-semibold text-[var(--ink)] min-w-0">
            <UserCheck className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
            <span className="truncate">Cliente</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowQuickCustomer(true)}
            className="min-h-[34px] text-[var(--accent)] hover:bg-[var(--accent-soft)] shrink-0 px-2"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Nuevo cliente
          </Button>
        </div>

        <div className="flex items-center gap-2 min-w-0 w-full">
          <div className="relative flex-1 min-w-0">
            <select
              aria-label="Seleccionar cliente"
              value={selectedCustomer?.id || ''}
              onChange={(e) => {
                const cust = customers.find((c) => c.id === e.target.value) || null
                setSelectedCustomer(cust)
              }}
              className="w-full max-w-full min-h-[44px] md:min-h-[38px] appearance-none rounded-[6px] border border-[var(--line)] bg-[var(--surface)] pl-3 pr-9 text-[16px] md:text-[14px] text-[var(--ink)] truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
            >
              <option value="">Cliente de mostrador (contado)</option>
              {customers
                .filter((c) => c.id !== WALK_IN_CUSTOMER_ID)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.docNumber} ({PRICE_TIER_LABELS[c.priceTier]})
                  </option>
                ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-2)]"
              aria-hidden="true"
            />
          </div>

          {selectedCustomer && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setSelectedCustomer(null)}
              className="shrink-0 min-h-[44px] md:min-h-[38px] min-w-[44px] md:min-w-[38px] text-[var(--ink-2)] hover:text-[var(--bad)]"
              title="Volver a cliente de mostrador"
              aria-label="Quitar cliente seleccionado"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        {selectedCustomer && (
          <div className="space-y-2 min-w-0 pt-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
              <Badge variant="default">
                {PRICE_TIER_LABELS[selectedCustomer.priceTier]}
                {selectedCustomer.discountPercentage > 0
                  ? ` · -${selectedCustomer.discountPercentage}%`
                  : ''}
              </Badge>
              {selectedCustomer.creditLimit > 0 && (
                <span className="text-[var(--ink-2)] tabular-nums">
                  Cupo:{' '}
                  <strong className="font-semibold text-[var(--ok)]">
                    {formatCOP(
                      Math.max(0, selectedCustomer.creditLimit - (selectedCustomer.usedCredit || 0))
                    )}
                  </strong>
                </span>
              )}
            </div>

            {selectedCustomer.fleet && selectedCustomer.fleet.length > 0 && (
              <div className="relative flex items-center min-w-0">
                <Car
                  className="pointer-events-none absolute left-2.5 h-4 w-4 text-[var(--ink-2)]"
                  aria-hidden="true"
                />
                <select
                  aria-label="Vehículo del cliente"
                  value={selectedMachineryPlate || ''}
                  onChange={(e) => setSelectedMachineryPlate(e.target.value || null)}
                  className="w-full min-h-[40px] md:min-h-[36px] appearance-none rounded-[6px] border border-[var(--line)] bg-[var(--surface)] pl-8 pr-9 text-[16px] md:text-[13px] text-[var(--ink)] truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
                >
                  <option value="">Vehículo (opcional)...</option>
                  {selectedCustomer.fleet.map((m) => (
                    <option key={m.id} value={m.licensePlate}>
                      {m.brand} {m.model} {m.year} · {m.licensePlate}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-2)]"
                  aria-hidden="true"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Líneas de la cuenta (única zona desplazable para mantener "Cobrar" siempre visible) */}
      <div className="px-3.5 py-3 flex-1 min-h-[116px] overflow-y-auto overscroll-contain divide-y divide-[var(--line)]">
        {items.length === 0 ? (
          <div className="py-10 text-center text-[var(--ink-2)] space-y-2">
            <ShoppingCart className="h-7 w-7 mx-auto opacity-50" aria-hidden="true" />
            <p className="text-[14px] font-medium text-[var(--ink)]">La cuenta está vacía</p>
            <p className="text-[13px]">
              Toca «Agregar» en cualquier repuesto del catálogo para empezar.
            </p>
          </div>
        ) : (
          items.map((it, idx) => {
            const lineCalc = cartCalculation?.lineas[idx]
            const lineTotal = lineCalc ? lineCalc.baseFinal : it.quantity * it.unitPrice

            return (
              <div key={it.product.id} className="py-3 first:pt-0 last:pb-0 space-y-2.5 min-w-0">
                <div className="flex items-start justify-between gap-3 min-w-0">
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="font-mono text-[13px] font-medium text-[var(--ink-2)] truncate">
                      {it.product.sku}
                    </p>
                    <p
                      className="text-[14px] font-medium text-[var(--ink)] line-clamp-2"
                      title={it.product.technicalName}
                    >
                      {it.product.technicalName}
                    </p>
                    <p className="text-[13px] text-[var(--ink-2)] tabular-nums">
                      {formatCOP(it.unitPrice)} c/u · Máx. {it.product.currentStock}
                    </p>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <span className="font-semibold text-[15px] text-[var(--ink)] block">
                      {formatCOP(lineTotal)}
                    </span>
                    {it.discountPct > 0 && (
                      <span className="text-[13px] text-[var(--ok)] font-medium">
                        -{it.discountPct}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Controles táctiles (>= 40px) */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center border border-[var(--line)] rounded-[6px] bg-[var(--surface)] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => handleQuantityChange(it.product, it.quantity - 1)}
                      aria-label={`Disminuir cantidad de ${it.product.sku}`}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-2)] cursor-pointer"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      aria-label={`Cantidad de ${it.product.sku}`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={it.product.currentStock}
                      value={it.quantity}
                      onChange={(e) =>
                        handleQuantityChange(it.product, Number(e.target.value))
                      }
                      className="w-12 min-h-[40px] text-center tabular-nums text-[16px] lg:text-[15px] font-medium border-x border-[var(--line)] bg-transparent text-[var(--ink)] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={it.quantity >= it.product.currentStock}
                      onClick={() => handleQuantityChange(it.product, it.quantity + 1)}
                      aria-label={`Aumentar cantidad de ${it.product.sku}`}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-2)] disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 text-[13px] text-[var(--ink-2)]">
                      <span>Dto %</span>
                      <input
                        aria-label={`Descuento de ${it.product.sku}`}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={100}
                        value={it.discountPct || ''}
                        placeholder="0"
                        onChange={(e) =>
                          updateDiscount(it.product.id, Number(e.target.value))
                        }
                        className="w-14 min-h-[40px] rounded-[6px] border border-[var(--line)] bg-[var(--surface)] px-2 text-center tabular-nums text-[16px] lg:text-[14px] text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      />
                    </label>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeItem(it.product.id)}
                      aria-label={`Quitar ${it.product.sku} de la cuenta`}
                      className="text-[var(--ink-2)] hover:text-[var(--bad)] hover:bg-[var(--bad-bg)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Liquidación de totales y acciones (siempre visible al pie) */}
      {items.length > 0 && (
        <div className="px-3.5 py-3 border-t border-[var(--line)] bg-[var(--bg)]/45 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={globalDiscountId} className="inline-flex items-center gap-1.5 text-[13px] text-[var(--ink-2)]">
              <Percent className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Descuento global
            </Label>
            <div className="flex items-center gap-1.5">
              <Input
                id={globalDiscountId}
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={globalDiscountPct || ''}
                placeholder="0"
                onChange={(e) => setGlobalDiscountPct(Number(e.target.value))}
                className="w-16 min-h-[38px] text-center tabular-nums px-2"
              />
              <span className="text-[14px] text-[var(--ink-2)]">%</span>
            </div>
          </div>

          <div className="space-y-1 pt-2 border-t border-[var(--line)] text-[14px]">
            <div className="flex justify-between gap-2 text-[var(--ink-2)]">
              <span>
                Subtotal ({totalUnits} {totalUnits === 1 ? 'unidad' : 'unidades'})
              </span>
              <span className="tabular-nums shrink-0">{formatCOP(subtotalAmount)}</span>
            </div>
            {totalDiscountAmount > 0 && (
              <div className="flex justify-between gap-2 text-[var(--ok)]">
                <span>Descuentos</span>
                <span className="tabular-nums shrink-0">-{formatCOP(totalDiscountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between gap-2 text-[var(--ink-2)]">
              <span>IVA (19%)</span>
              <span className="tabular-nums shrink-0">{formatCOP(taxAmount)}</span>
            </div>
            <div className="flex justify-between items-baseline gap-2 pt-2 border-t border-[var(--line)] font-semibold text-[var(--ink)]">
              <span className="text-[15px]">Total a cobrar</span>
              <span className="text-[21px] font-semibold text-[var(--accent)] tabular-nums shrink-0">
                {formatCOP(totalAmount)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowHoldNotesDialog(true)}
              className="w-full"
            >
              <PauseCircle className="h-4 w-4 text-[var(--warn)]" aria-hidden="true" />
              Pausar
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => clearCart()}
              className="w-full text-[var(--ink-2)] hover:text-[var(--bad)]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Limpiar
            </Button>
          </div>

          <Button
            type="button"
            size="lg"
            onClick={() => {
              setShowMobileCartSheet(false)
              setShowPaymentModal(true)
            }}
            className="w-full font-semibold"
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            Cobrar · <span className="tabular-nums">{formatCOP(totalAmount)}</span>
          </Button>
        </div>
      )}
    </div>
  )

  return (
    <div className="space-y-3.5 md:space-y-4 pb-28 lg:pb-0 min-w-0">
      <PageHeader
        title="Vender"
        subtitle="Elige repuestos, asigna cliente y cobra."
        actions={
          parkedSales.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowParkedModal(true)}
              className="border-[var(--warn)]/40 bg-[var(--warn-bg)] text-[var(--warn)]"
            >
              <PauseCircle className="h-4 w-4" aria-hidden="true" />
              {parkedSales.length} en espera
            </Button>
          ) : undefined
        }
      />

      {/* Grid principal: Catálogo (izq) + Cuenta fija en escritorio (der) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start min-w-0">
        {/* Columna Catálogo */}
        <div className="lg:col-span-7 space-y-4 min-w-0">
          {/* Buscador y categorías */}
          <div className="space-y-2.5 min-w-0">
            <div className="relative flex items-center">
              <Search
                className="absolute left-3 h-4 w-4 text-[var(--ink-2)] pointer-events-none"
                aria-hidden="true"
              />
              <Input
                type="search"
                enterKeyHint="search"
                placeholder="Buscar repuesto, SKU o vehículo..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="pl-10 pr-10"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-1 inline-flex h-10 w-10 items-center justify-center rounded-[6px] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div
              className="flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto sm:overflow-visible no-scrollbar pb-0.5"
              role="tablist"
              aria-label="Filtrar catálogo por categoría"
            >
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.value
                return (
                  <button
                    key={cat.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(cat.value)}
                    className={cn(
                      'min-h-[38px] px-3 rounded-[6px] border text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer',
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                        : 'bg-[var(--surface)] text-[var(--ink-2)] border-[var(--line)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                    )}
                  >
                    {cat.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Barra de conteo, filtro por vehículo de flota y tarifa activa */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[13px] text-[var(--ink-2)]">
            <span className="tabular-nums">
              {filteredProducts.length}{' '}
              {filteredProducts.length === 1 ? 'repuesto' : 'repuestos'}
              {searchQuery ? ` para «${searchQuery}»` : ''}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedVehicle && (
                <button
                  type="button"
                  aria-pressed={effectiveFilterByVehicle}
                  onClick={() => setFilterByVehicle((prev) => !prev)}
                  className={cn(
                    'inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-[6px] border text-[13px] font-medium cursor-pointer',
                    effectiveFilterByVehicle
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                      : 'bg-[var(--surface)] text-[var(--accent)] border-[var(--accent)]/40 hover:bg-[var(--accent-soft)]'
                  )}
                >
                  <Car className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Para {selectedVehicle.brand} {selectedVehicle.model.split(' ')[0]} ({vehicleCompatibleCount})
                  </span>
                </button>
              )}
              {selectedCustomer?.priceTier === 'WHOLESALE' && (
                <Badge variant="default">Tarifa mayorista activa</Badge>
              )}
            </div>
          </div>

          {/* Lista / cuadrícula de repuestos */}
          {isLoadingProducts ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-36 rounded-[10px] border border-[var(--line)] bg-[var(--surface)]"
                />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <Card className="border-dashed p-8 text-center">
              <p className="text-[15px] font-medium text-[var(--ink)]">
                No hay repuestos que coincidan
              </p>
              <p className="text-[14px] text-[var(--ink-2)] mt-1">
                Prueba con otro nombre, código SKU o cambia la categoría.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredProducts.map((p) => {
                const isWholesale = selectedCustomer?.priceTier === 'WHOLESALE'
                const priceToShow = isWholesale ? p.wholesalePrice : p.publicPrice
                const isOutOfStock = p.currentStock <= 0
                const inCartQty = cartQtyByProductId.get(p.id) ?? 0
                const reachedMax = !isOutOfStock && inCartQty >= p.currentStock
                const bestSubstitute =
                  isOutOfStock || reachedMax
                    ? obtenerSustitutosDisponibles(p, products)[0] ?? null
                    : null
                const substitutePrice = bestSubstitute
                  ? isWholesale
                    ? bestSubstitute.wholesalePrice
                    : bestSubstitute.publicPrice
                  : 0

                return (
                  <Card
                    key={p.id}
                    className={cn(
                      'min-w-0 overflow-hidden flex flex-col justify-between transition-colors',
                      isOutOfStock
                        ? 'bg-[var(--surface-2)]/55'
                        : inCartQty > 0
                        ? 'border-[var(--accent)]'
                        : 'hover:border-[var(--ink-2)]/40'
                    )}
                  >
                    <CardContent
                      className={cn(
                        'p-3.5 md:p-4 flex flex-col justify-between flex-1 gap-2.5 min-w-0',
                        isOutOfStock && 'opacity-75'
                      )}
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-start justify-between gap-2 min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <ProductCategoryIcon
                              category={p.category}
                              size="sm"
                              className="shrink-0 text-[var(--ink-2)]"
                            />
                            <span className="font-mono text-[13px] font-medium text-[var(--ink)] truncate">
                              {p.sku}
                            </span>
                          </div>
                          <StockHealthBadge status={p.healthStatus} currentStock={p.currentStock} />
                        </div>

                        <div className="space-y-1 min-w-0">
                          <h3
                            className="text-[15px] font-semibold leading-snug text-[var(--ink)] line-clamp-2 break-words"
                            title={p.technicalName}
                          >
                            {p.technicalName}
                          </h3>
                          <p className="text-[13px] text-[var(--ink-2)] truncate">
                            {p.brand} · {p.compatibleModels[0] || 'Aplicación general'}
                          </p>
                        </div>

                        <div className="pt-0.5">
                          <PhysicalLocationBadge location={p.location} />
                        </div>
                      </div>

                      <div className="flex items-end justify-between gap-2 pt-2.5 border-t border-[var(--line)] min-w-0">
                        <div className="min-w-0">
                          <span className="text-[13px] text-[var(--ink-2)] block">
                            {isWholesale ? 'Mayorista' : 'Público'}
                          </span>
                          <p className="text-[17px] font-semibold text-[var(--ink)] tabular-nums leading-tight">
                            {formatCOP(priceToShow)}
                          </p>
                        </div>

                        <Button
                          type="button"
                          size="sm"
                          disabled={isOutOfStock || reachedMax}
                          onClick={() => handleAddProduct(p)}
                          className="min-h-[44px] md:min-h-[38px] px-3.5 shrink-0"
                        >
                          {!isOutOfStock && <Plus className="h-4 w-4" aria-hidden="true" />}
                          <span>{isOutOfStock ? 'Agotado' : 'Agregar'}</span>
                          {inCartQty > 0 && (
                            <span className="ml-0.5 inline-flex items-center justify-center rounded-[4px] bg-[var(--accent-fg)]/20 px-1.5 py-0.5 text-[13px] font-semibold tabular-nums">
                              {inCartQty}
                            </span>
                          )}
                        </Button>
                      </div>
                    </CardContent>

                    {/* Sustituto inmediato en mostrador para no perder la venta cuando el repuesto se agota */}
                    {bestSubstitute && (
                      <div className="px-3.5 py-2.5 border-t border-[var(--line)] bg-[var(--accent-soft)]/55 flex items-center justify-between gap-2 min-w-0">
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[var(--accent)] truncate">
                            Equivalente en bodega
                          </p>
                          <p className="text-[13px] text-[var(--ink)] truncate tabular-nums">
                            <span className="font-mono font-medium">{bestSubstitute.sku}</span> ·{' '}
                            {formatCOP(substitutePrice)} ({bestSubstitute.currentStock} uds)
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleAddProduct(bestSubstitute)}
                          aria-label={`Agregar equivalente ${bestSubstitute.sku}`}
                          className="min-h-[38px] px-2.5 shrink-0 border-[var(--accent)]/40 bg-[var(--surface)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          Usar
                        </Button>
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          )}
        </div>

        {/* Columna Cuenta fija en escritorio (>= 1024 px): se monta solo en escritorio para evitar IDs y controles duplicados */}
        {isDesktopPos && (
          <div className="lg:col-span-5 sticky top-4 min-w-0">
            <Card className="overflow-hidden min-w-0 max-h-[calc(100dvh-8.25rem)] flex flex-col">
              <div className="px-3.5 py-2.5 border-b border-[var(--line)] flex items-center justify-between gap-2 shrink-0">
                <h2 className="text-[16px] font-semibold text-[var(--ink)]">Cuenta</h2>
                {totalUnits > 0 && (
                  <Badge variant="default" className="tabular-nums">
                    {totalUnits} {totalUnits === 1 ? 'producto' : 'productos'}
                  </Badge>
                )}
              </div>
              {accountPanelContent}
            </Card>
          </div>
        )}
      </div>

      {/* Barra fija inferior de cuenta acoplada sobre la barra de navegación móvil (< 1024 px, sección 7.3) */}
      {!isDesktopPos && (
        <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom,0px))] min-[900px]:bottom-0 z-25 border-t border-[var(--line)] bg-[var(--surface)] px-3.5 py-2">
          <div className="mx-auto max-w-2xl flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowMobileCartSheet(true)}
              className="flex-1 min-w-0 min-h-[44px] pr-2 rounded-[6px] flex items-center justify-between gap-2 text-left hover:bg-[var(--surface-2)] cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[var(--ink)] tabular-nums truncate">
                  {totalUnits > 0
                    ? `${totalUnits} ${totalUnits === 1 ? 'producto' : 'productos'} · ${formatCOP(totalAmount)}`
                    : 'Cuenta vacía'}
                </p>
                <p className="text-[13px] text-[var(--ink-2)] truncate">
                  {selectedCustomer ? selectedCustomer.name : 'Cliente de mostrador · Ver cuenta'}
                </p>
              </div>
              <ChevronUp className="h-4 w-4 text-[var(--ink-2)] shrink-0" aria-hidden="true" />
            </button>

            <Button
              type="button"
              onClick={() => {
                if (items.length > 0) {
                  setShowPaymentModal(true)
                } else {
                  setShowMobileCartSheet(true)
                }
              }}
              className="min-h-[44px] px-4 shrink-0 font-semibold"
            >
              {items.length > 0 ? 'Cobrar' : 'Ver cuenta'}
            </Button>
          </div>
        </div>
      )}

      {/* Hoja inferior de Cuenta en móvil (< 1024 px, sección 7.3) */}
      {!isDesktopPos && showMobileCartSheet && (
        <div
          className="fixed inset-0 z-40 flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Cuenta de la venta"
        >
          <div
            aria-hidden="true"
            onClick={() => setShowMobileCartSheet(false)}
            className="mobile-sheet-backdrop fixed inset-0 bg-black/45"
          />

          <div
            className="mobile-sheet-panel relative z-10 w-full rounded-t-[12px] border-t border-[var(--line)] bg-[var(--surface)] max-h-[92dvh] flex flex-col overflow-hidden"
            style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
          >
            <div className="pt-2 pb-1 flex justify-center shrink-0">
              <div className="h-1 w-10 rounded-full bg-[var(--line)]" aria-hidden="true" />
            </div>
            <div className="px-3.5 py-2 border-b border-[var(--line)] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-[17px] font-semibold text-[var(--ink)]">Cuenta</h2>
                {totalUnits > 0 && (
                  <Badge variant="default" className="tabular-nums">
                    {totalUnits} {totalUnits === 1 ? 'producto' : 'productos'}
                  </Badge>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowMobileCartSheet(false)}
                aria-label="Cerrar cuenta"
                className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] text-[var(--ink-2)] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {accountPanelContent}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Cobro */}
      <PaymentModal open={showPaymentModal} onOpenChange={setShowPaymentModal} />

      {/* Modal Rápido de Registro de Cliente */}
      <QuickCustomerModal
        open={showQuickCustomer}
        onClose={() => setShowQuickCustomer(false)}
        onCustomerCreated={(newCust) => {
          setSelectedCustomer(newCust)
        }}
      />

      {/* Diálogo para pausar venta */}
      <Dialog open={showHoldNotesDialog} onOpenChange={setShowHoldNotesDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PauseCircle className="h-5 w-5 text-[var(--warn)]" aria-hidden="true" />
              Poner venta en espera
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <p className="text-[14px] text-[var(--ink-2)]">
              Guarda esta cuenta mientras atiendes a otro cliente y recupérala después.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor={holdNotesId}>Nota o referencia (opcional)</Label>
              <Input
                id={holdNotesId}
                placeholder="Ej. Retira en mostrador"
                value={holdNotes}
                onChange={(e) => setHoldNotes(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowHoldNotesDialog(false)}
            >
              Cancelar
            </Button>
            <Button type="button" onClick={handleConfirmParkSale}>
              Guardar en espera
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo de ventas en espera */}
      <Dialog open={showParkedModal} onOpenChange={setShowParkedModal}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PauseCircle className="h-5 w-5 text-[var(--warn)]" aria-hidden="true" />
              Ventas en espera ({parkedSales.length})
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-2.5 max-h-[360px] overflow-y-auto overscroll-contain py-1">
            {parkedSales.length === 0 ? (
              <p className="text-[14px] text-[var(--ink-2)] text-center py-6">
                No hay ventas en espera.
              </p>
            ) : (
              parkedSales.map((ps) => {
                const count = ps.items.reduce((s, it) => s + it.quantity, 0)
                const saleTotal = ps.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)

                return (
                  <div
                    key={ps.id}
                    className="p-3 rounded-[6px] border border-[var(--line)] bg-[var(--bg)]/50 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[13px] font-medium text-[var(--ink)]">
                          {ps.id}
                        </span>
                        <span className="text-[13px] text-[var(--ink-2)]">
                          {formatDateTime(ps.timestamp)}
                        </span>
                      </div>
                      <p className="text-[14px] font-semibold text-[var(--ink)] truncate">
                        {ps.customer?.name || 'Cliente de mostrador'}
                      </p>
                      <p className="text-[13px] text-[var(--ink-2)] tabular-nums">
                        {count} {count === 1 ? 'repuesto' : 'repuestos'} · Aprox.{' '}
                        {formatCOP(saleTotal)}
                        {ps.notes ? ` · ${ps.notes}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          resumeParkedSale(ps.id)
                          setShowParkedModal(false)
                          toast.success(`Venta ${ps.id} recuperada.`)
                        }}
                      >
                        <PlayCircle className="h-4 w-4" aria-hidden="true" />
                        Reanudar
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeParkedSale(ps.id)}
                        aria-label={`Eliminar venta pausada ${ps.id}`}
                        className="text-[var(--ink-2)] hover:text-[var(--bad)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowParkedModal(false)}
            >
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
