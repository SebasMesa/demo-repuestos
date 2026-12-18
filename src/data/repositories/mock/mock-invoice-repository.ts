import type { InvoiceRepository } from '../invoice-repository'
import type {
  Invoice,
  InvoiceFilters,
  CreateInvoiceInput,
  PaymentMethod,
  InvoiceLineItem,
  PaymentRecord,
} from '../../schema/invoice'
import {
  addCalendarDaysYmd,
  calcularDeudaCliente,
  calcularEstadoSaludStock,
  calcularPagadoReal,
  calcularVenta,
  DEMO_BUSINESS_ID,
  evaluarEstadoFactura,
  IVA_RATE,
  validarAbono,
  validarAnulacion,
  validarVentaCredito,
  ymdToMiddayIso,
} from '@/domain'
import type { DemoStateStore } from '@/data/storage/demo-storage'
import { simulateLatency } from './delay'

function nextInvoiceSequence(invoices: ReadonlyArray<Invoice>): number {
  let max = 0
  for (const inv of invoices) {
    const match = /^FAC-(\d+)$/.exec(inv.number)
    if (match) {
      max = Math.max(max, Number(match[1]))
    }
  }
  return max + 1
}

export class MockInvoiceRepository implements InvoiceRepository {
  private readonly store: DemoStateStore

  constructor(store: DemoStateStore) {
    this.store = store
  }

  async getAll(filters?: InvoiceFilters): Promise<Invoice[]> {
    await simulateLatency(this.store.delayMs)
    let result = this.store.getSnapshot().facturas

    if (filters) {
      if (filters.query) {
        const q = filters.query.toLowerCase().trim()
        result = result.filter(
          (inv) =>
            inv.number.toLowerCase().includes(q) ||
            inv.customerName.toLowerCase().includes(q) ||
            inv.customerDocNumber.includes(q) ||
            inv.sellerName.toLowerCase().includes(q)
        )
      }

      if (filters.status) {
        result = result.filter((inv) => inv.status === filters.status)
      }

      if (filters.customerId) {
        result = result.filter((inv) => inv.customerId === filters.customerId)
      }

      if (filters.sellerId) {
        result = result.filter((inv) => inv.sellerId === filters.sellerId)
      }

      if (filters.isOverdue) {
        result = result.filter((inv) => inv.isOverdue)
      }

      if (filters.dateFrom) {
        result = result.filter((inv) => inv.issueDate >= (filters.dateFrom ?? ''))
      }

      if (filters.dateTo) {
        result = result.filter((inv) => inv.issueDate <= (filters.dateTo ?? ''))
      }
    }

    return result.sort((a, b) => new Date(b.issueDate).getTime() - new Date(a.issueDate).getTime())
  }

  async getById(id: string): Promise<Invoice | null> {
    await simulateLatency(this.store.delayMs)
    const inv = this.store.getSnapshot().facturas.find((i) => i.id === id)
    return inv ?? null
  }

  async create(data: CreateInvoiceInput, sellerId: string, sellerName: string): Promise<Invoice> {
    await simulateLatency(this.store.delayMs)

    return this.store.mutate((draft, hoyYmd) => {
      if (data.items.length === 0) {
        throw new Error('Agrega al menos un repuesto para registrar la venta.')
      }

      const customer = draft.clientes.find((c) => c.id === data.customerId)
      if (!customer) {
        throw new Error('Cliente no encontrado')
      }

      // Validar cantidades agregadas por producto antes de descontar inventario.
      const requestedByProduct = new Map<string, number>()
      for (const itemInput of data.items) {
        if (!Number.isInteger(itemInput.quantity) || itemInput.quantity <= 0) {
          throw new Error('La cantidad debe ser un entero mayor que 0.')
        }
        requestedByProduct.set(
          itemInput.productId,
          (requestedByProduct.get(itemInput.productId) ?? 0) + itemInput.quantity
        )
      }

      const productsForLines = data.items.map((itemInput) => {
        const prod = draft.productos.find((p) => p.id === itemInput.productId)
        if (!prod) {
          throw new Error(`Producto ${itemInput.productId} no encontrado`)
        }
        const totalQty = requestedByProduct.get(prod.id) ?? 0
        if (prod.currentStock < totalQty) {
          throw new Error(
            `Solo quedan ${prod.currentStock} unidades de "${prod.technicalName}". Baja la cantidad para seguir.`
          )
        }
        return prod
      })

      const globalDiscountPct = data.globalDiscountPct ?? 0
      const calc = calcularVenta(
        data.items.map((it) => ({
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          discountPercentage: it.discountPercentage ?? 0,
        })),
        globalDiscountPct
      )

      for (const p of data.payments) {
        if (!Number.isFinite(p.amount) || p.amount <= 0) {
          throw new Error('El valor de cada medio de pago debe ser mayor que 0.')
        }
      }

      const paidAmount = calcularPagadoReal(data.payments)
      if (paidAmount > calc.total) {
        throw new Error('El valor pagado supera el total de la factura.')
      }

      const balance = calc.total - paidAmount
      if (balance > 0) {
        const deudaActual = calcularDeudaCliente(customer.id, draft.facturas)
        validarVentaCredito({
          customer,
          deudaActual,
          saldoNuevo: balance,
        })
      }

      const seq = nextInvoiceSequence(draft.facturas)
      const seqPad = String(seq).padStart(4, '0')
      const invoiceId = `inv_${seqPad}`
      const invoiceNumber = `FAC-${seqPad}`
      const now = new Date().toISOString()

      const items: InvoiceLineItem[] = data.items.map((_, idx) => {
        const prod = productsForLines[idx]!
        const linea = calc.lineas[idx]!
        return {
          id: `item_${seqPad}_${idx + 1}`,
          productId: prod.id,
          sku: prod.sku,
          name: prod.technicalName,
          quantity: linea.quantity,
          unitPrice: linea.unitPrice,
          unitCost: prod.averageCost,
          discountPercentage: linea.discountPercentage,
          discountAmount: linea.descuentoTotal,
          taxRate: IVA_RATE,
          taxAmount: linea.iva,
          subtotal: linea.baseFinal,
          total: linea.total,
        }
      })

      // Descontar inventario físico y registrar cada salida en Kardex.
      items.forEach((item, idx) => {
        const prod = productsForLines[idx]!
        const before = prod.currentStock
        const after = before - item.quantity
        prod.currentStock = after
        prod.healthStatus = calcularEstadoSaludStock(after, prod.minStock, prod.maxStock)
        prod.updatedAt = now

        draft.movimientos.unshift({
          id: `mov_${invoiceId}_${idx + 1}`,
          businessId: DEMO_BUSINESS_ID,
          productId: prod.id,
          type: 'SALE',
          quantity: -item.quantity,
          unitCost: prod.averageCost,
          balanceBefore: before,
          balanceAfter: after,
          referenceId: invoiceId,
          referenceNumber: invoiceNumber,
          reason: `Salida por venta ${invoiceNumber}`,
          userId: sellerId,
          userName: sellerName,
          createdAt: now,
          updatedAt: now,
        })
      })

      // Solo se registran pagos reales recibidos (el crédito nunca cuenta como pago).
      const payments: PaymentRecord[] = data.payments
        .filter((p) => p.method !== 'CREDIT')
        .map((p, idx) => ({
          id: `pay_${seqPad}_${idx + 1}`,
          date: now,
          amount: Math.round(p.amount),
          method: p.method,
          reference: p.reference,
          recordedByUserId: sellerId,
          recordedByUserName: sellerName,
        }))

      const defaultDueDate =
        balance > 0
          ? ymdToMiddayIso(addCalendarDaysYmd(hoyYmd, customer.creditGraceDays || 30))
          : ymdToMiddayIso(hoyYmd)

      const rawInvoice: Invoice = {
        id: invoiceId,
        businessId: DEMO_BUSINESS_ID,
        number: invoiceNumber,
        customerId: customer.id,
        customerName: customer.name,
        customerDocNumber: customer.docNumber,
        sellerId,
        sellerName,
        issueDate: now,
        dueDate: data.dueDate ?? defaultDueDate,
        items,
        subtotal: calc.baseFinalTotal,
        totalDiscount: calc.descuentoTotal,
        globalDiscountPct: globalDiscountPct > 0 ? globalDiscountPct : undefined,
        taxRate: IVA_RATE,
        taxAmount: calc.ivaTotal,
        total: calc.total,
        payments,
        paidAmount,
        balance,
        status: 'PENDING',
        isOverdue: false,
        daysOverdue: 0,
        notes: data.notes,
        createdAt: now,
        updatedAt: now,
      }

      const evalRes = evaluarEstadoFactura(rawInvoice, hoyYmd)
      const createdInvoice: Invoice = {
        ...rawInvoice,
        ...evalRes,
      }

      draft.facturas.unshift(createdInvoice)
      return createdInvoice
    })
  }

  async addPayment(
    invoiceId: string,
    payment: {
      amount: number
      method: PaymentMethod
      reference?: string
      notes?: string
      userId: string
      userName: string
    }
  ): Promise<Invoice> {
    await simulateLatency(this.store.delayMs)

    return this.store.mutate((draft, hoyYmd) => {
      const idx = draft.facturas.findIndex((i) => i.id === invoiceId)
      if (idx === -1) {
        throw new Error(`Factura con ID ${invoiceId} no encontrada`)
      }

      const invoice = draft.facturas[idx]!
      const currentEval = evaluarEstadoFactura(invoice, hoyYmd)
      const currentInvoice: Invoice = { ...invoice, ...currentEval }

      validarAbono({
        invoice: currentInvoice,
        amount: payment.amount,
        method: payment.method,
      })

      const now = new Date().toISOString()
      const appliedAmount = Math.round(payment.amount)
      const nextPayments: PaymentRecord[] = [
        ...currentInvoice.payments,
        {
          id: `pay_${currentInvoice.number}_${currentInvoice.payments.length + 1}`,
          date: now,
          amount: appliedAmount,
          method: payment.method,
          reference: payment.reference,
          notes: payment.notes,
          recordedByUserId: payment.userId,
          recordedByUserName: payment.userName,
        },
      ]

      const nextEval = evaluarEstadoFactura(
        { ...currentInvoice, payments: nextPayments },
        hoyYmd
      )

      const updated: Invoice = {
        ...currentInvoice,
        payments: nextPayments,
        ...nextEval,
        updatedAt: now,
      }

      draft.facturas[idx] = updated
      return updated
    })
  }

  async cancel(
    invoiceId: string,
    reason: string,
    userId: string,
    userName: string
  ): Promise<Invoice> {
    await simulateLatency(this.store.delayMs)

    return this.store.mutate((draft) => {
      const idx = draft.facturas.findIndex((i) => i.id === invoiceId)
      if (idx === -1) {
        throw new Error(`Factura ${invoiceId} no encontrada`)
      }

      const invoice = draft.facturas[idx]!
      validarAnulacion({ invoice })

      const now = new Date().toISOString()
      const cancelled: Invoice = {
        ...invoice,
        status: 'CANCELLED',
        balance: 0,
        isOverdue: false,
        daysOverdue: 0,
        cancelledAt: now,
        cancelReason: reason,
        updatedAt: now,
      }
      draft.facturas[idx] = cancelled

      // Devolver inventario como RETURN sin modificar costo promedio ni último costo (F13).
      invoice.items.forEach((item, lineIdx) => {
        const prod = draft.productos.find((p) => p.id === item.productId)
        if (!prod) return

        const before = prod.currentStock
        const after = before + item.quantity
        prod.currentStock = after
        prod.healthStatus = calcularEstadoSaludStock(after, prod.minStock, prod.maxStock)
        prod.updatedAt = now

        draft.movimientos.unshift({
          id: `mov_ret_${invoice.id}_${lineIdx + 1}`,
          businessId: DEMO_BUSINESS_ID,
          productId: prod.id,
          type: 'RETURN',
          quantity: item.quantity,
          unitCost: item.unitCost,
          balanceBefore: before,
          balanceAfter: after,
          referenceId: invoice.id,
          referenceNumber: invoice.number,
          reason: `Devolución por anulación de ${invoice.number}: ${reason}`,
          userId,
          userName,
          createdAt: now,
          updatedAt: now,
        })
      })

      return cancelled
    })
  }

  async getReceivables(): Promise<Invoice[]> {
    await simulateLatency(this.store.delayMs)
    return this.store
      .getSnapshot()
      .facturas.filter((inv) => inv.balance > 0 && inv.status !== 'CANCELLED')
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
  }
}
