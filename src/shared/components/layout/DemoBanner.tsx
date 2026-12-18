import { useEffect, useMemo } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { useInvoices } from '@/features/billing/hooks/useInvoices'
import { useProducts } from '@/features/inventory/hooks/useProducts'
import { useGuidedTourStore } from '@/stores/guidedTourStore'
import { evaluarPruebaGuiada, PORTFOLIO_URL } from '@/domain'
import { cn } from '@/shared/lib/utils'
import { CheckCircle2, ExternalLink, Play } from 'lucide-react'

/**
 * Franja discreta y permanente en toda la demo (sección 7.4).
 * Muestra el aviso de datos locales, el acceso a «Pruébala en un minuto» con progreso real
 * y el enlace «Volver al portafolio».
 */
export function DemoBanner() {
  const routerState = useRouterState()
  const currentPath = routerState.location.pathname

  const { data: invoices = [] } = useInvoices()
  const { data: products = [] } = useProducts()

  const isOpen = useGuidedTourStore((s) => s.isOpen)
  const toggleOpen = useGuidedTourStore((s) => s.toggleOpen)
  const setOpen = useGuidedTourStore((s) => s.setOpen)
  const visitedInventoryAfterSale = useGuidedTourStore((s) => s.visitedInventoryAfterSale)
  const visitedReceivablesAfterSale = useGuidedTourStore((s) => s.visitedReceivablesAfterSale)
  const hasAutoOpenedCompletion = useGuidedTourStore((s) => s.hasAutoOpenedCompletion)
  const markVisitedInventory = useGuidedTourStore((s) => s.markVisitedInventory)
  const markVisitedReceivables = useGuidedTourStore((s) => s.markVisitedReceivables)
  const markAutoOpenedCompletion = useGuidedTourStore((s) => s.markAutoOpenedCompletion)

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

  const step1Done = Boolean(evaluation.steps[0]?.done)

  // Registrar visita real a Inventario y Cartera únicamente después de completar la venta del paso 1
  useEffect(() => {
    if (!step1Done) return
    if (currentPath === '/inventario' && !visitedInventoryAfterSale) {
      markVisitedInventory()
    }
    if (currentPath === '/cartera' && !visitedReceivablesAfterSale) {
      markVisitedReceivables()
    }
  }, [
    step1Done,
    currentPath,
    visitedInventoryAfterSale,
    visitedReceivablesAfterSale,
    markVisitedInventory,
    markVisitedReceivables,
  ])

  // Al completar los 4 pasos por primera vez, abrir el panel para mostrar el cierre y contacto
  useEffect(() => {
    if (evaluation.allCompleted && !hasAutoOpenedCompletion) {
      markAutoOpenedCompletion()
      setOpen(true)
    }
  }, [evaluation.allCompleted, hasAutoOpenedCompletion, markAutoOpenedCompletion, setOpen])

  return (
    <div
      role="region"
      aria-label="Aviso de demostración"
      className="shrink-0 border-b border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink-2)] text-[13px] px-3.5 min-[900px]:px-6 py-1.5"
    >
      <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between md:gap-4 min-w-0">
        <p className="leading-snug text-[var(--ink-2)] min-w-0">
          Demo con datos inventados. Lo que escribas se queda en tu navegador.
        </p>

        <div className="flex flex-wrap min-[360px]:flex-nowrap items-center justify-between md:justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleOpen}
            aria-expanded={isOpen}
            aria-controls="guided-tour-panel"
            className={cn(
              'inline-flex items-center gap-1 md:gap-1.5 min-h-[44px] md:min-h-[30px] px-2 md:px-2.5 rounded-[6px] border text-[13px] font-medium whitespace-nowrap cursor-pointer',
              evaluation.allCompleted
                ? 'border-[var(--ok)]/40 bg-[var(--ok-bg)] text-[var(--ok)]'
                : isOpen
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'border-[var(--accent)]/40 bg-[var(--surface)] text-[var(--accent)] hover:bg-[var(--accent-soft)]'
            )}
          >
            {evaluation.allCompleted ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>Pruébala en un minuto</span>
            <span className="tabular-nums opacity-85">({evaluation.completedCount}/4)</span>
          </button>

          <a
            href={PORTFOLIO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 min-h-[44px] md:min-h-[30px] text-[13px] font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Volver al portafolio</span>
            <ExternalLink className="h-3 w-3 md:h-3.5 md:w-3.5 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  )
}
