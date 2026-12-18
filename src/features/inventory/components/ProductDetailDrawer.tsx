import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/components/ui/dialog'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/shared/components/ui/tabs'
import { Button } from '@/shared/components/ui/button'
import { StockHealthBadge } from './StockHealthBadge'
import { PhysicalLocationBadge } from './PhysicalLocationBadge'
import { ProductCategoryIcon } from '@/shared/components/ProductCategoryIcon'
import { RequireRole } from '@/shared/security/RequireRole'
import { formatCOP } from '@/shared/lib/currency'
import { formatDate, getDaysRemaining } from '@/shared/lib/dates'
import { CATEGORY_LABELS } from '@/domain'
import { useProductSubstitutes } from '../hooks/useProducts'
import type { Product } from '@/data/schema/product'
import { BarcodeLabelModal } from '@/shared/components/global/BarcodeLabelModal'
import {
  Wrench,
  Boxes,
  ShieldCheck,
  Package,
  Layers,
  Sparkles,
  History,
  Scale,
  CheckCircle2,
  AlertTriangle,
  Barcode,
} from 'lucide-react'

interface ProductDetailDrawerProps {
  product: Product | null
  open: boolean
  onClose: () => void
  onOpenAdjustment: (product: Product) => void
  onOpenKardex: (product: Product) => void
}

export function ProductDetailDrawer({
  product,
  open,
  onClose,
  onOpenAdjustment,
  onOpenKardex,
}: ProductDetailDrawerProps) {
  const [isLabelModalOpen, setIsLabelModalOpen] = useState(false)
  const { data: substitutes } = useProductSubstitutes(product?.id)

  if (!product) return null

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-6">
        <DialogHeader className="border-b border-border/60 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-primary px-2 py-0.5 rounded bg-primary/10 border border-primary/20">
                  {product.sku}
                </span>
                <span className="text-xs text-muted-foreground font-mono">OEM: {product.oemCode}</span>
                <StockHealthBadge status={product.healthStatus} currentStock={product.currentStock} />
              </div>
              <DialogTitle className="text-lg font-bold text-foreground">{product.technicalName}</DialogTitle>
              <DialogDescription className="text-xs">
                Marca: <span className="font-semibold text-foreground">{product.brand}</span> · Categoría:{' '}
                <span className="font-semibold text-foreground">{CATEGORY_LABELS[product.category]}</span>
              </DialogDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsLabelModalOpen(true)}
              >
                <Barcode className="h-4 w-4" aria-hidden="true" />
                <span>Etiqueta</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenKardex(product)}
              >
                <History className="h-4 w-4" aria-hidden="true" />
                <span>Movimientos</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => onOpenAdjustment(product)}
              >
                <Scale className="h-4 w-4" aria-hidden="true" />
                <span>Ajustar stock</span>
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Contenido con pestañas */}
        <div className="flex-1 overflow-y-auto py-2">
          <Tabs defaultValue="general" className="w-full">
            <TabsList className="grid grid-cols-4 w-full mb-4">
              <TabsTrigger value="general" className="text-xs gap-1.5">
                <Boxes className="h-3.5 w-3.5" />
                <span>Ficha Técnica</span>
              </TabsTrigger>
              <TabsTrigger value="substitutes" className="text-xs gap-1.5">
                <Layers className="h-3.5 w-3.5" />
                <span>Sustitutos ({substitutes?.length || 0})</span>
              </TabsTrigger>
              <TabsTrigger value="kits" className="text-xs gap-1.5" disabled={!product.isKit}>
                <Package className="h-3.5 w-3.5" />
                <span>Combo / Kit</span>
              </TabsTrigger>
              <TabsTrigger
                value="serialNumbers"
                className="text-xs gap-1.5"
                disabled={!product.isSerialized}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Series & Garantía</span>
              </TabsTrigger>
            </TabsList>

            {/* PESTAÑA 1: FICHA TÉCNICA */}
            <TabsContent value="general" className="space-y-4">
              {/* Imagen y Datos Clave */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Identificación visual por categoría (F17: sin fotos externas) */}
                <div className="flex flex-col items-center">
                  <ProductCategoryIcon
                    category={product.category}
                    size="lg"
                    showLabel
                    className="h-44 w-full"
                  />
                </div>

                {/* Precios y Márgenes */}
                <div className="md:col-span-2 space-y-3">
                  <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg bg-card border border-border shadow-2xs">
                    <div>
                      <span className="text-[11px] text-muted-foreground font-medium">Precio Venta Público</span>
                      <p className="text-xl font-bold tabular-nums text-foreground">
                        {formatCOP(product.publicPrice)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-foreground font-medium">Precio Mayorista / Taller</span>
                      <p className="text-xl font-bold tabular-nums text-primary">
                        {formatCOP(product.wholesalePrice)}
                      </p>
                    </div>

                    {/* Costos protegidos por RBAC: Solo visible para Administrador */}
                    <RequireRole roles={['ADMIN']}>
                      <div className="border-t border-border/60 pt-2 col-span-2 grid grid-cols-3 gap-2">
                        <div>
                          <span className="text-[10px] text-muted-foreground">Costo Promedio</span>
                          <p className="text-sm font-semibold tabular-nums text-muted-foreground">
                            {formatCOP(product.averageCost)}
                          </p>
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground">Último Costo Compra</span>
                          <p className="text-sm font-semibold tabular-nums text-muted-foreground">
                            {formatCOP(product.lastPurchaseCost)}
                          </p>
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground">Margen Bruto Est.</span>
                          <p className="text-sm font-semibold tabular-nums text-emerald-600">
                            {product.publicPrice > 0
                              ? Math.round(((product.publicPrice - product.averageCost) / product.publicPrice) * 100)
                              : 0}%
                          </p>
                        </div>
                      </div>
                    </RequireRole>
                  </div>

                  {/* Ubicación y Niveles de Stock */}
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-muted/30 border border-border text-xs">
                    <div>
                      <span className="text-muted-foreground font-medium block mb-1">Ubicación Física en Bodega</span>
                      <PhysicalLocationBadge location={product.location} />
                    </div>
                    <div>
                      <span className="text-muted-foreground font-medium block mb-1">Control de Existencias</span>
                      <div className="flex items-center gap-3 text-xs tabular-nums">
                        <span>Min: <strong>{product.minStock}</strong></span>
                        <span>Actual: <strong className="text-primary">{product.currentStock}</strong></span>
                        <span>Max: <strong>{product.maxStock}</strong></span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modelos de Vehículos / Maquinaria Compatibles */}
              <div className="space-y-2 p-3.5 rounded-lg bg-card border border-border">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Wrench className="h-4 w-4 text-primary" />
                  <span>Aplicaciones y Vehículos Compatibles</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {product.compatibleModels.map((model, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 text-xs rounded-md bg-muted/60 text-foreground font-medium border border-border/50"
                    >
                      {model}
                    </span>
                  ))}
                </div>
              </div>
            </TabsContent>

            {/* PESTAÑA 2: REPUESTOS SUSTITUTOS */}
            <TabsContent value="substitutes" className="space-y-3">
              {!substitutes || substitutes.length === 0 ? (
                <div className="py-8 text-center text-xs text-muted-foreground border border-dashed rounded-lg p-6">
                  No hay repuestos sustitutos configurados para esta referencia.
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Estas referencias alternativas pueden reemplazar física y funcionalmente a este repuesto:
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {substitutes.map((sub) => (
                      <div
                        key={sub.id}
                        className="p-3 rounded-lg border border-border bg-card flex items-start justify-between gap-3 shadow-2xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-primary">{sub.sku}</span>
                            <span className="text-[11px] text-muted-foreground">{sub.brand}</span>
                          </div>
                          <p className="text-xs font-medium text-foreground mt-0.5 line-clamp-1">
                            {sub.technicalName}
                          </p>
                          <p className="text-xs font-bold tabular-nums text-foreground mt-1">
                            {formatCOP(sub.publicPrice)}
                          </p>
                        </div>
                        <StockHealthBadge status={sub.healthStatus} currentStock={sub.currentStock} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>

            {/* PESTAÑA 3: KITS Y COMBOS */}
            <TabsContent value="kits" className="space-y-3">
              {product.isKit && product.kitItems && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-primary/5 text-primary text-xs border border-primary/20">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>Este repuesto se vende como combo promocional agrupado.</span>
                  </div>
                  <div className="space-y-2">
                    {product.kitItems.map((it, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg border border-border bg-card flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <span className="h-6 w-6 rounded-full bg-muted flex items-center justify-center font-bold text-[11px]">
                            {it.quantity}x
                          </span>
                          <span className="font-medium text-foreground">{it.productName || it.productId}</span>
                        </div>
                        {it.unitPrice && (
                          <span className="font-bold tabular-nums text-muted-foreground">
                            {formatCOP(it.unitPrice)} c/u
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>

            {/* PESTAÑA 4: NÚMEROS DE SERIE & GARANTÍAS */}
            <TabsContent value="serialNumbers" className="space-y-3">
              {product.isSerialized && product.serialNumbers ? (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Equipos de alto valor con número de serie individual registrado y estado de garantía:
                  </p>
                  <div className="space-y-2">
                    {product.serialNumbers.map((sn, idx) => {
                      const daysLeft = sn.warrantyExpiryDate ? getDaysRemaining(sn.warrantyExpiryDate) : 0
                      const isExpired = daysLeft <= 0

                      return (
                        <div
                          key={idx}
                          className="p-3 rounded-lg border border-border bg-card flex items-center justify-between text-xs"
                        >
                          <div className="space-y-0.5">
                            <span className="font-mono font-bold text-foreground">{sn.serialNumber}</span>
                            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                              <span>Vigencia hasta: {formatDate(sn.warrantyExpiryDate)}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {isExpired ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Garantía Expirada
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {daysLeft} días restantes
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ) : null}
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>

      <BarcodeLabelModal
        product={product}
        open={isLabelModalOpen}
        onClose={() => setIsLabelModalOpen(false)}
      />
    </Dialog>
  )
}
