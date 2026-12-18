import { useEffect, useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useInvoices } from '@/features/billing/hooks/useInvoices'
import { useProducts } from '@/features/inventory/hooks/useProducts'
import { useCustomers } from '@/features/customers/hooks/useCustomers'
import { usePosCartStore } from '@/stores/posCartStore'
import { useGuidedTourStore } from '@/stores/guidedTourStore'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { Button } from '@/shared/components/ui/button'
import { formatCOP } from '@/shared/lib/currency'
import { cn } from '@/shared/lib/utils'
import {
  evaluarPruebaGuiada,
  GUIDED_CUSTOMER_ID,
  GUIDED_PRODUCT_ID,
  GUIDED_PRODUCT_SKU,
  WHATSAPP_CONTACT_URL,
  type GuidedTourStepStatus,
} from '@/domain'
import { ArrowRight, Check, MessageCircle, X } from 'lucide-react'
import { toast } from 'sonner'

/**
 * Panel «Pruébala en un minuto» (sección 7.4).
 * Cada paso se marca únicamente por los cambios reales en los datos (inventario, factura y cartera).
 * En escritorio se acopla en la parte inferior de la barra lateral (248 px dentro de los 264 px)
 * para no tapar nunca el contenido principal; en celular sube como hoja sólida.
 */
export function GuidedTourPanel() {
  const navigate = useNavigate()
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  const isOpen = useGuidedTourStore((s) => s.isOpen)
  const setOpen = useGuidedTourStore((s) => s.setOpen)
  const visitedInventoryAfterSale = useGuidedTourStore((s) => s.visitedInventoryAfterSale)
  const visitedReceivablesAfterSale = useGuidedTourStore((s) => s.visitedReceivablesAfterSale)

  const { data: invoices = [] } = useInvoices()
  const { data: products = [] } = useProducts()
  const { data: customers = [] } = useCustomers()

  const clearCart = usePosCartStore((s) => s.clearCart)
  const setSelectedCustomer = usePosCartStore((s) => s.setSelectedCustomer)
  const addItem = usePosCartStore((s) => s.addItem)

  const evaluation = useMemo(
    () =>
      evaluarPruebaGuiada({
        invoices,
        products,
        visits: {
          visitedInventoryAfterSale,
          visitedReceivablesAfterSale,
        },
      }),
    [invoices, products, visitedInventoryAfterSale, visitedReceivablesAfterSale]
  )

  // Escape cierra solo la hoja modal en celular; en escritorio no interfiere con otros diálogos
  useEffect(() => {
    if (!isOpen || isDesktop) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, isDesktop, setOpen])

  if (!isOpen) return null

  const firstPendingStepId = evaluation.steps.find((s) => !s.done)?.id ?? null

  const handleGoToStep = (stepId: GuidedTourStepStatus['id']) => {
    toast.dismiss()

    if (stepId === 'sell') {
      const targetCustomer = customers.find((c) => c.id === GUIDED_CUSTOMER_ID) ?? null
      const targetProduct = products.find((p) => p.id === GUIDED_PRODUCT_ID) ?? null

      // Paso 1: dejar la cuenta preparada con Taller Los Cedros y 2 filtros (sección 7.4)
      if (targetCustomer && targetProduct && targetProduct.currentStock >= 2) {
        clearCart()
        setSelectedCustomer(targetCustomer)
        addItem(targetProduct, 2)
        toast.info('Cuenta preparada: 2 filtros para Taller Los Cedros', {
          description: 'Pulsa Cobrar, elige la pestaña Crédito y confirma la venta.',
        })
      } else {
        toast.info('Selecciona 2 filtros con existencias para Taller Los Cedros en Vender.')
      }
      if (!isDesktop) setOpen(false)
      void navigate({ to: '/vender' })
      return
    }

    if (stepId === 'inventory') {
      const targetSku = evaluation.soldProduct?.sku ?? GUIDED_PRODUCT_SKU
      if (!isDesktop) setOpen(false)
      void navigate({ to: '/inventario', search: { q: targetSku } })
      return
    }

    if (stepId === 'receivables' || stepId === 'payment') {
      if (!isDesktop) setOpen(false)
      void navigate({ to: '/cartera', search: { q: 'Taller Los Cedros' } })
    }
  }

  const getStepDetail = (step: GuidedTourStepStatus): string => {
    if (step.id === 'sell') {
      if (step.done && evaluation.qualifyingInvoice) {
        return `${evaluation.qualifyingInvoice.number} · ${formatCOP(evaluation.qualifyingInvoice.total)} a crédito`
      }
      return 'Deja lista la cuenta con 2 filtros y cóbrala a crédito.'
    }
    if (step.id === 'inventory') {
      if (step.done && evaluation.soldProduct) {
        return `${evaluation.soldProduct.sku} bajó a ${evaluation.soldProduct.currentStock} uds`
      }
      return 'Abre Inventario para comprobar el descuento automático.'
    }
    if (step.id === 'receivables') {
      if (step.done && evaluation.qualifyingInvoice) {
        return `${evaluation.qualifyingInvoice.number} visible en Cartera`
      }
      return 'Revisa la factura recién creada en la lista de saldos.'
    }
    if (step.done && evaluation.qualifyingInvoice) {
      return `Abonado ${formatCOP(evaluation.qualifyingInvoice.paidAmount)} · Queda ${formatCOP(
        evaluation.qualifyingInvoice.balance
      )}`
    }
    return 'Pulsa Abonar en Cartera y registra un pago parcial o total.'
  }

  const bodyContent = (
    <div className="flex flex-1 min-h-0 flex-col min-w-0">
      {/* Encabezado y progreso real */}
      <div
        className={cn(
          'border-b border-[var(--line)] flex items-center justify-between gap-2 shrink-0',
          isDesktop ? 'px-3 py-2.5' : 'px-4 py-3'
        )}
      >
        <div className="min-w-0">
          <h2
            className={cn(
              'font-semibold text-[var(--ink)] leading-tight',
              isDesktop ? 'text-[15px]' : 'text-[16px]'
            )}
          >
            Pruébala en un minuto
          </h2>
          <p className="text-[13px] text-[var(--ink-2)] leading-snug tabular-nums">
            {evaluation.completedCount} de 4 pasos comprobados en los datos
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Cerrar guía"
          className={cn(
            'inline-flex items-center justify-center rounded-[6px] text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] cursor-pointer shrink-0',
            isDesktop ? 'h-9 w-9' : 'h-11 w-11'
          )}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Barra de progreso por 4 segmentos */}
      <div
        className={cn('grid grid-cols-4 gap-1.5 shrink-0', isDesktop ? 'px-3 pt-2.5 pb-0.5' : 'px-4 pt-3 pb-1')}
        aria-hidden="true"
      >
        {evaluation.steps.map((step) => (
          <div
            key={step.id}
            className={cn(
              'h-1.5 rounded-full transition-colors duration-150',
              step.done ? 'bg-[var(--ok)]' : 'bg-[var(--surface-2)]'
            )}
          />
        ))}
      </div>

      {/* Lista de los 4 pasos */}
      <ol
        className={cn(
          'flex-1 min-h-0 overflow-y-auto overscroll-contain',
          isDesktop && evaluation.allCompleted
            ? 'px-3 py-2 space-y-1.5'
            : isDesktop
            ? 'p-3 space-y-2'
            : 'p-3.5 space-y-2'
        )}
      >
        {evaluation.steps.map((step) => {
          const isCurrent = step.id === firstPendingStepId
          const isCompactDesktopDone = isDesktop && evaluation.allCompleted && step.done
          return (
            <li
              key={step.id}
              className={cn(
                'rounded-[8px] border transition-colors',
                isCompactDesktopDone ? 'px-2 py-1.5' : 'p-2.5',
                step.done
                  ? 'border-[var(--ok)]/35 bg-[var(--ok-bg)]/45'
                  : isCurrent
                  ? 'border-[var(--accent)]/50 bg-[var(--accent-soft)]/35'
                  : 'border-[var(--line)] bg-[var(--surface)]'
              )}
            >
              <div className={cn('flex gap-2 min-w-0', isCompactDesktopDone ? 'items-center' : 'items-start gap-2.5')}>
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex shrink-0 items-center justify-center rounded-full text-[13px] font-semibold tabular-nums',
                    isCompactDesktopDone ? 'h-5 w-5' : 'mt-0.5 h-6 w-6',
                    step.done
                      ? 'bg-[var(--ok)] text-[var(--success-foreground)]'
                      : isCurrent
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'bg-[var(--surface-2)] text-[var(--ink-2)]'
                  )}
                >
                  {step.done ? <Check className={isCompactDesktopDone ? 'h-3 w-3' : 'h-3.5 w-3.5'} /> : step.number}
                </span>

                <div className="flex-1 min-w-0 space-y-1">
                  <p
                    className={cn(
                      'font-semibold leading-snug',
                      isCompactDesktopDone ? 'text-[13px] truncate' : isDesktop ? 'text-[13px]' : 'text-[14px]',
                      step.done ? 'text-[var(--ok)]' : 'text-[var(--ink)]'
                    )}
                    title={isCompactDesktopDone ? `${step.title} — ${getStepDetail(step)}` : undefined}
                  >
                    {step.title}
                  </p>
                  {!isCompactDesktopDone && (
                    <p className="text-[13px] text-[var(--ink-2)] leading-snug tabular-nums">
                      {getStepDetail(step)}
                    </p>
                  )}

                  {!step.done && (
                    <div className="pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant={isCurrent ? 'default' : 'outline'}
                        onClick={() => handleGoToStep(step.id)}
                        aria-label={`Llévame ahí: ${step.title}`}
                        className={cn(
                          'px-3 text-[13px]',
                          isDesktop ? 'min-h-[34px] w-full justify-between' : 'min-h-[44px]'
                        )}
                      >
                        <span>Llévame ahí</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ol>

      {/* Cierre al completar los 4 pasos (sección 7.4 literal) */}
      {evaluation.allCompleted && (
        <div
          className={cn(
            'border-t border-[var(--line)] bg-[var(--ok-bg)]/55 space-y-2.5 shrink-0',
            isDesktop ? 'p-3' : 'px-4 py-3.5'
          )}
        >
          <p className="text-[13px] md:text-[14px] font-semibold text-[var(--ink)] leading-snug">
            Eso es todo: una venta movió inventario, factura y cartera a la vez.
          </p>
          <div className={cn('flex gap-2', isDesktop ? 'flex-col' : 'flex-row items-center')}>
            <a
              href={WHATSAPP_CONTACT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                'inline-flex items-center justify-center gap-2 px-3 rounded-[6px] bg-[var(--accent)] text-[var(--accent-fg)] text-[13px] md:text-[14px] font-semibold hover:opacity-90 whitespace-nowrap',
                isDesktop ? 'w-full min-h-[38px]' : 'flex-1 min-h-[44px]'
              )}
            >
              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Hablar con Sebastian</span>
            </a>
            {!isDesktop && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(false)}
                className="bg-[var(--surface)] min-h-[44px] px-4"
              >
                Seguir
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )

  // Escritorio (>= 1024 px): acoplado dentro de la columna izquierda (248 px dentro de los 264 px del menú)
  if (isDesktop) {
    return (
      <section
        id="guided-tour-panel"
        aria-label="Pruébala en un minuto"
        className="tour-card-enter fixed bottom-3 left-2 z-35 w-[248px] max-w-[calc(100vw-1rem)] max-h-[min(392px,calc(100dvh-10rem))] flex flex-col rounded-[10px] border border-[var(--line)] bg-[var(--surface)] shadow-sm overflow-hidden"
      >
        {bodyContent}
      </section>
    )
  }

  // Celular / tablet (< 1024 px): hoja inferior sólida
  return (
    <div
      id="guided-tour-panel"
      role="dialog"
      aria-modal="true"
      aria-label="Pruébala en un minuto"
      className="fixed inset-0 z-45 flex items-end"
    >
      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className="mobile-sheet-backdrop fixed inset-0 bg-black/45"
      />
      <div
        className="mobile-sheet-panel relative z-10 w-full rounded-t-[12px] border-t border-[var(--line)] bg-[var(--surface)] max-h-[88dvh] flex flex-col overflow-hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="pt-2 pb-0.5 flex justify-center shrink-0">
          <div className="h-1 w-10 rounded-full bg-[var(--line)]" aria-hidden="true" />
        </div>
        {bodyContent}
      </div>
    </div>
  )
}
