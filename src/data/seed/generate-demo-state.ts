import type { Customer } from '@/data/schema/customer'
import type { Invoice, InvoiceLineItem, PaymentMethod, PaymentRecord } from '@/data/schema/invoice'
import type { Product } from '@/data/schema/product'
import type { StockMovement } from '@/data/schema/stock-movement'
import {
  addCalendarDaysYmd,
  calcularDeudaCliente,
  calcularVenta,
  DEMO_BUSINESS_ID,
  evaluarEstadoFactura,
  toLocalYmd,
  verificarInvariantes,
  WALK_IN_CUSTOMER_ID,
  ymdToMiddayIso,
  type DemoState,
} from '@/domain'
import { createSeedCatalog } from './catalog.seed'
import { createSeedCustomers } from './customers.seed'
import { DEMO_SEED, mulberry32, pick, randInt } from './prng'

interface OpenSlotSpec {
  customerId: string
  dueOffsetDays: number
  partialPayRatio: number
}

const OPEN_SLOTS: ReadonlyArray<OpenSlotSpec> = [
  // 6 al día (> 7 días) — cust_01 tiene exactamente 1 aquí
  { customerId: 'cust_01', dueOffsetDays: 22, partialPayRatio: 0 },
  { customerId: 'cust_02', dueOffsetDays: 14, partialPayRatio: 0 },
  { customerId: 'cust_03', dueOffsetDays: 26, partialPayRatio: 0.4 },
  { customerId: 'cust_04', dueOffsetDays: 11, partialPayRatio: 0 },
  { customerId: 'cust_08', dueOffsetDays: 19, partialPayRatio: 0.35 },
  { customerId: 'cust_12', dueOffsetDays: 28, partialPayRatio: 0 },
  // 3 por vencer (0 a 7 días)
  { customerId: 'cust_05', dueOffsetDays: 2, partialPayRatio: 0 },
  { customerId: 'cust_06', dueOffsetDays: 5, partialPayRatio: 0.5 },
  { customerId: 'cust_09', dueOffsetDays: 7, partialPayRatio: 0 },
  // 2 mora 1 a 30 días
  { customerId: 'cust_10', dueOffsetDays: -8, partialPayRatio: 0 },
  { customerId: 'cust_13', dueOffsetDays: -23, partialPayRatio: 0.3 },
  // 2 mora 31 a 60 días
  { customerId: 'cust_14', dueOffsetDays: -37, partialPayRatio: 0 },
  { customerId: 'cust_15', dueOffsetDays: -54, partialPayRatio: 0 },
  // 1 mora > 60 días
  { customerId: 'cust_03', dueOffsetDays: -72, partialPayRatio: 0 },
]

function isSunday(ymd: string): boolean {
  return new Date(ymdToMiddayIso(ymd)).getUTCDay() === 0
}

function shiftOffSunday(ymd: string, minYmd: string, maxYmd: string): string {
  let current = ymd
  if (isSunday(current)) {
    const prev = addCalendarDaysYmd(current, -1)
    current = prev >= minYmd ? prev : addCalendarDaysYmd(current, 1)
  }
  if (current > maxYmd) {
    current = addCalendarDaysYmd(maxYmd, isSunday(maxYmd) ? -1 : 0)
  }
  if (current < minYmd) {
    current = addCalendarDaysYmd(minYmd, isSunday(minYmd) ? 1 : 0)
  }
  return current
}

function pickNonSundayIssueYmd(
  rng: () => number,
  anclaYmd: string,
  minYmd: string
): string {
  for (let attempt = 0; attempt < 25; attempt++) {
    const offset = -randInt(rng, 0, 178)
    const candidate = addCalendarDaysYmd(anclaYmd, offset)
    const day = new Date(ymdToMiddayIso(candidate)).getUTCDay()
    if (day === 0) continue
    // Más ventas entre semana (lunes a viernes) que sábado
    if (day === 6 && rng() > 0.32) continue
    return candidate
  }
  return shiftOffSunday(addCalendarDaysYmd(anclaYmd, -3), minYmd, anclaYmd)
}

/**
 * Genera el estado inicial determinista (65 productos, 16 clientes, 120 facturas
 * en los últimos 6 meses sin domingos, 14 abiertas en los tramos exactos y Kardex cuadrado).
 */
export function generateDemoState(anclaYmd: string = toLocalYmd()): DemoState {
  const rng = mulberry32(DEMO_SEED)
  const products = createSeedCatalog(anclaYmd)
  const customers = createSeedCustomers(anclaYmd)

  const customerById = new Map<string, Customer>(customers.map((c) => [c.id, c]))
  const minHistoryYmd = addCalendarDaysYmd(anclaYmd, -180)
  const initialDateYmd = addCalendarDaysYmd(anclaYmd, -185)
  const initialDateIso = ymdToMiddayIso(initialDateYmd)

  // Excluir productos de costo unitario muy alto del relleno aleatorio para que nunca excedan cupos pequeños.
  const activeProducts = products.filter((p) => p.currentStock > 0)
  const moderateProducts = activeProducts.filter((p) => p.publicPrice <= 650_000)
  const paymentMethods: ReadonlyArray<Exclude<PaymentMethod, 'CREDIT'>> = [
    'CASH',
    'TRANSFER',
    'CARD',
  ]

  interface DraftInvoiceSpec {
    slotOrder: number
    customer: Customer
    issueYmd: string
    dueYmd: string
    items: { product: Product; quantity: number }[]
    partialPayRatio: number
    isPaidInFull: boolean
    sellerId: string
    sellerName: string
    method: Exclude<PaymentMethod, 'CREDIT'>
  }

  const specs: DraftInvoiceSpec[] = []

  // 1) Las 14 facturas con saldo abierto
  OPEN_SLOTS.forEach((slot, idx) => {
    const customer = customerById.get(slot.customerId)!
    const dueYmd = addCalendarDaysYmd(anclaYmd, slot.dueOffsetDays)
    const rawIssueOffset = Math.min(
      -1,
      slot.dueOffsetDays - Math.max(15, customer.creditGraceDays || 30)
    )
    const clampedIssueYmd =
      rawIssueOffset < -178
        ? addCalendarDaysYmd(anclaYmd, -178)
        : addCalendarDaysYmd(anclaYmd, rawIssueOffset)
    const issueYmd = shiftOffSunday(clampedIssueYmd, minHistoryYmd, anclaYmd)

    const prodCount = slot.customerId === 'cust_01' ? 1 : randInt(rng, 1, 2)
    const chosen: { product: Product; quantity: number }[] = []
    const usedIds = new Set<string>()

    if (slot.customerId === 'cust_01') {
      const p = products.find((x) => x.id === 'prod_06')!
      chosen.push({ product: p, quantity: 2 })
    } else {
      for (let j = 0; j < prodCount; j++) {
        const pool = moderateProducts.filter((p) => !usedIds.has(p.id))
        const p = pick(rng, pool)
        usedIds.add(p.id)
        chosen.push({ product: p, quantity: randInt(rng, 1, 3) })
      }
    }

    specs.push({
      slotOrder: idx,
      customer,
      issueYmd,
      dueYmd,
      items: chosen,
      partialPayRatio: slot.partialPayRatio,
      isPaidInFull: false,
      sellerId: idx % 2 === 0 ? 'usr_seller_01' : 'usr_admin_01',
      sellerName: idx % 2 === 0 ? 'Vendedor de la demo' : 'Admin de la demo',
      method: pick(rng, paymentMethods),
    })
  })

  // 2) Las 106 facturas cerradas (PAGADAS)
  const closedCount = 120 - OPEN_SLOTS.length
  const creditEligibleCustomers = customers.filter((c) => c.id !== WALK_IN_CUSTOMER_ID)

  for (let i = 0; i < closedCount; i++) {
    const roll = rng()
    const customer =
      roll < 0.25
        ? customerById.get(WALK_IN_CUSTOMER_ID)!
        : pick(rng, creditEligibleCustomers)

    const issueYmd = pickNonSundayIssueYmd(rng, anclaYmd, minHistoryYmd)
    const prodCount = randInt(rng, 1, 3)
    const chosen: { product: Product; quantity: number }[] = []
    const usedIds = new Set<string>()

    for (let j = 0; j < prodCount; j++) {
      const pool = activeProducts.filter((p) => !usedIds.has(p.id))
      const p = pick(rng, pool)
      usedIds.add(p.id)
      chosen.push({ product: p, quantity: randInt(rng, 1, 4) })
    }

    specs.push({
      slotOrder: OPEN_SLOTS.length + i,
      customer,
      issueYmd,
      dueYmd: issueYmd,
      items: chosen,
      partialPayRatio: 1,
      isPaidInFull: true,
      sellerId: i % 3 === 0 ? 'usr_admin_01' : 'usr_seller_01',
      sellerName: i % 3 === 0 ? 'Admin de la demo' : 'Vendedor de la demo',
      method: pick(rng, paymentMethods),
    })
  }

  // Ordenar cronológicamente ascendente para asignar consecutivos FAC-0001..FAC-0120 y Kardex.
  specs.sort((a, b) => {
    if (a.issueYmd !== b.issueYmd) return a.issueYmd.localeCompare(b.issueYmd)
    return a.slotOrder - b.slotOrder
  })

  const soldTotals = new Map<string, number>()
  const invoices: Invoice[] = specs.map((spec, idx) => {
    const seq = idx + 1
    const seqPad = String(seq).padStart(4, '0')
    const invoiceId = `inv_${seqPad}`
    const invoiceNumber = `FAC-${seqPad}`
    const issueIso = ymdToMiddayIso(spec.issueYmd)
    const dueIso = ymdToMiddayIso(spec.dueYmd)

    const lineInputs = spec.items.map(({ product, quantity }) => {
      soldTotals.set(product.id, (soldTotals.get(product.id) ?? 0) + quantity)
      const unitPrice =
        spec.customer.priceTier === 'WHOLESALE'
          ? product.wholesalePrice
          : product.publicPrice
      return {
        quantity,
        unitPrice,
        discountPercentage: spec.customer.discountPercentage,
      }
    })

    const calc = calcularVenta(lineInputs, 0)
    const items: InvoiceLineItem[] = spec.items.map(({ product }, lineIdx) => {
      const l = calc.lineas[lineIdx]!
      return {
        id: `item_${seqPad}_${lineIdx + 1}`,
        productId: product.id,
        sku: product.sku,
        name: product.technicalName,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        unitCost: product.averageCost,
        discountPercentage: l.discountPercentage,
        discountAmount: l.descuentoTotal,
        taxRate: 0.19,
        taxAmount: l.iva,
        subtotal: l.baseFinal,
        total: l.total,
      }
    })

    const payments: PaymentRecord[] = []
    if (spec.isPaidInFull) {
      payments.push({
        id: `pay_${seqPad}_1`,
        date: issueIso,
        amount: calc.total,
        method: spec.method,
        reference:
          spec.method === 'CASH'
            ? undefined
            : spec.method === 'TRANSFER'
            ? `TR-${seqPad}`
            : `VCH-${seqPad}`,
        recordedByUserId: spec.sellerId,
        recordedByUserName: spec.sellerName,
      })
    } else if (spec.partialPayRatio > 0) {
      const abono = Math.max(1_000, Math.round((calc.total * spec.partialPayRatio) / 1000) * 1000)
      const safeAbono = Math.min(abono, calc.total - 1_000)
      if (safeAbono > 0) {
        payments.push({
          id: `pay_${seqPad}_1`,
          date: ymdToMiddayIso(addCalendarDaysYmd(spec.issueYmd, 3)),
          amount: safeAbono,
          method: spec.method,
          reference:
            spec.method === 'CASH'
              ? undefined
              : spec.method === 'TRANSFER'
              ? `AB-${seqPad}`
              : `VCH-${seqPad}`,
          recordedByUserId: spec.sellerId,
          recordedByUserName: spec.sellerName,
        })
      }
    }

    const baseInvoice: Invoice = {
      id: invoiceId,
      businessId: DEMO_BUSINESS_ID,
      number: invoiceNumber,
      customerId: spec.customer.id,
      customerName: spec.customer.name,
      customerDocNumber: spec.customer.docNumber,
      sellerId: spec.sellerId,
      sellerName: spec.sellerName,
      issueDate: issueIso,
      dueDate: dueIso,
      items,
      subtotal: calc.baseFinalTotal,
      totalDiscount: calc.descuentoTotal,
      taxRate: 0.19,
      taxAmount: calc.ivaTotal,
      total: calc.total,
      payments,
      paidAmount: 0,
      balance: calc.total,
      status: 'PENDING',
      isOverdue: false,
      daysOverdue: 0,
      createdAt: issueIso,
      updatedAt: issueIso,
    }

    const evalRes = evaluarEstadoFactura(baseInvoice, anclaYmd)
    return {
      ...baseInvoice,
      ...evalRes,
    }
  })

  // 3) Construir Kardex hacia atrás para que saldo final === product.currentStock
  const runningBalance = new Map<string, number>()
  const movimientos: StockMovement[] = []

  for (const prod of products) {
    const sold = soldTotals.get(prod.id) ?? 0
    const initialQty = prod.currentStock + sold
    runningBalance.set(prod.id, initialQty)

    movimientos.push({
      id: `mov_init_${prod.id}`,
      businessId: DEMO_BUSINESS_ID,
      productId: prod.id,
      type: 'INITIAL',
      quantity: initialQty,
      unitCost: prod.averageCost,
      balanceBefore: 0,
      balanceAfter: initialQty,
      referenceNumber: 'INV-INICIAL',
      reason: 'Saldo inicial de bodega',
      userId: 'usr_admin_01',
      userName: 'Admin de la demo',
      createdAt: initialDateIso,
      updatedAt: initialDateIso,
    })
  }

  for (const inv of invoices) {
    inv.items.forEach((item, lineIdx) => {
      const before = runningBalance.get(item.productId) ?? 0
      const after = before - item.quantity
      runningBalance.set(item.productId, after)

      movimientos.push({
        id: `mov_${inv.id}_${lineIdx + 1}`,
        businessId: DEMO_BUSINESS_ID,
        productId: item.productId,
        type: 'SALE',
        quantity: -item.quantity,
        unitCost: item.unitCost,
        balanceBefore: before,
        balanceAfter: after,
        referenceId: inv.id,
        referenceNumber: inv.number,
        reason: `Venta ${inv.number}`,
        userId: inv.sellerId,
        userName: inv.sellerName,
        createdAt: inv.issueDate,
        updatedAt: inv.issueDate,
      })
    })
  }

  // 4) Sincronizar deuda de cada cliente desde sus facturas abiertas
  const clientesConDeuda = customers.map((c) => ({
    ...c,
    usedCredit: calcularDeudaCliente(c.id, invoices),
  }))

  const state: DemoState = {
    version: 1,
    ancla: anclaYmd,
    modificado: false,
    productos: products,
    clientes: clientesConDeuda,
    facturas: invoices,
    movimientos,
  }

  verificarInvariantes(state, anclaYmd)
  return state
}
