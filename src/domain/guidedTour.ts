import type { Invoice } from '@/data/schema/invoice'
import type { Product } from '@/data/schema/product'

/** Enlaces externos oficiales de la sección 7.4 */
export const PORTFOLIO_URL = 'https://sebasmesa.github.io/portafolio/'
export const WHATSAPP_CONTACT_TEXT =
  'Hola Sebastian, probé la demo de repuestos y quiero algo parecido para mi negocio.'
export const WHATSAPP_CONTACT_URL = `https://wa.me/573127490977?text=${encodeURIComponent(
  WHATSAPP_CONTACT_TEXT
)}`

/** Identificadores base de la prueba guiada de un minuto */
export const GUIDED_CUSTOMER_ID = 'cust_01'
export const GUIDED_PRODUCT_ID = 'prod_01'
export const GUIDED_PRODUCT_SKU = 'FIL-NOR-001'
export const GUIDED_INITIAL_SEED_INVOICES = 120

export interface GuidedTourVisitFlags {
  visitedInventoryAfterSale: boolean
  visitedReceivablesAfterSale: boolean
}

export interface GuidedTourStepStatus {
  id: 'sell' | 'inventory' | 'receivables' | 'payment'
  number: 1 | 2 | 3 | 4
  title: string
  done: boolean
  evidence: string | null
}

export interface GuidedTourEvaluation {
  steps: ReadonlyArray<GuidedTourStepStatus>
  completedCount: number
  allCompleted: boolean
  qualifyingInvoice: Invoice | null
  soldProduct: Product | null
}

function parseInvoiceSequence(number: string): number {
  const match = /^FAC-(\d+)$/.exec(number.trim())
  return match ? Number(match[1]) : 0
}

function isCreditSaleInvoice(inv: Invoice): boolean {
  if (inv.balance > 0) return true
  const issueDay = inv.issueDate.slice(0, 10)
  const dueDay = inv.dueDate.slice(0, 10)
  return dueDay > issueDay
}

function countFilterUnits(inv: Invoice): { prod01Qty: number; anyFilterQty: number } {
  let prod01Qty = 0
  let anyFilterQty = 0
  for (const item of inv.items) {
    if (item.productId === GUIDED_PRODUCT_ID) {
      prod01Qty += item.quantity
      anyFilterQty += item.quantity
    } else if (item.sku.toUpperCase().startsWith('FIL-')) {
      anyFilterQty += item.quantity
    }
  }
  return { prod01Qty, anyFilterQty }
}

/**
 * Evalúa los 4 pasos de «Pruébala en un minuto» exclusivamente contra el estado real
 * de facturas e inventario (sección 7.4). Nunca se marca un paso por hacer clic en "siguiente".
 */
export function evaluarPruebaGuiada(params: {
  invoices: ReadonlyArray<Invoice>
  products: ReadonlyArray<Product>
  visits: GuidedTourVisitFlags
}): GuidedTourEvaluation {
  const { invoices, products, visits } = params

  // Facturas nuevas (creadas por encima de las 120 iniciales) para Taller Los Cedros a crédito con >= 2 filtros
  const newCustomerCreditInvoices = invoices
    .filter((inv) => {
      if (inv.status === 'CANCELLED') return false
      if (inv.customerId !== GUIDED_CUSTOMER_ID) return false
      if (parseInvoiceSequence(inv.number) <= GUIDED_INITIAL_SEED_INVOICES) return false
      if (!isCreditSaleInvoice(inv)) return false
      const { anyFilterQty } = countFilterUnits(inv)
      return anyFilterQty >= 2
    })
    .sort((a, b) => parseInvoiceSequence(b.number) - parseInvoiceSequence(a.number))

  // Priorizar una factura con 2+ unidades de prod_01 y, si existe alguna con abono, priorizarla
  const qualifyingInvoice =
    newCustomerCreditInvoices.find(
      (inv) => countFilterUnits(inv).prod01Qty >= 2 && inv.paidAmount > 0
    ) ??
    newCustomerCreditInvoices.find((inv) => countFilterUnits(inv).prod01Qty >= 2) ??
    newCustomerCreditInvoices[0] ??
    null

  const soldProductId = qualifyingInvoice
    ? qualifyingInvoice.items.find((it) => it.productId === GUIDED_PRODUCT_ID)?.productId ??
      qualifyingInvoice.items.find((it) => it.sku.toUpperCase().startsWith('FIL-'))?.productId ??
      GUIDED_PRODUCT_ID
    : GUIDED_PRODUCT_ID

  const soldProduct = products.find((p) => p.id === soldProductId) ?? null

  const step1Done = Boolean(qualifyingInvoice)
  const step4Done = Boolean(
    qualifyingInvoice &&
      qualifyingInvoice.paidAmount > 0 &&
      qualifyingInvoice.payments.some((p) => p.method !== 'CREDIT' && p.amount > 0)
  )
  const step2Done = Boolean(step1Done && soldProduct && visits.visitedInventoryAfterSale)
  const step3Done = Boolean(step1Done && (visits.visitedReceivablesAfterSale || step4Done))

  const steps: GuidedTourStepStatus[] = [
    {
      id: 'sell',
      number: 1,
      title: 'Vende 2 filtros a crédito a Taller Los Cedros',
      done: step1Done,
      evidence: qualifyingInvoice ? `${qualifyingInvoice.number} creada` : null,
    },
    {
      id: 'inventory',
      number: 2,
      title: 'Mira cómo bajó el inventario',
      done: step2Done,
      evidence:
        step2Done && soldProduct
          ? `${soldProduct.sku}: ${soldProduct.currentStock} uds`
          : null,
    },
    {
      id: 'receivables',
      number: 3,
      title: 'Encuentra la deuda en Cartera',
      done: step3Done,
      evidence:
        step3Done && qualifyingInvoice
          ? `${qualifyingInvoice.number} localizada`
          : null,
    },
    {
      id: 'payment',
      number: 4,
      title: 'Registra un abono',
      done: step4Done,
      evidence:
        step4Done && qualifyingInvoice
          ? `Abono registrado en ${qualifyingInvoice.number}`
          : null,
    },
  ]

  const completedCount = steps.filter((s) => s.done).length

  return {
    steps,
    completedCount,
    allCompleted: completedCount === steps.length,
    qualifyingInvoice,
    soldProduct,
  }
}
