import type { Customer } from '@/data/schema/customer'
import type { Invoice } from '@/data/schema/invoice'
import type { Product } from '@/data/schema/product'
import type { StockMovement } from '@/data/schema/stock-movement'
import { WALK_IN_CUSTOMER_ID } from './labels'
import {
  calcularDeudaCliente,
  calcularPagadoReal,
  calcularTotalCartera,
  evaluarEstadoFactura,
  toLocalYmd,
} from './credit'

export interface DemoState {
  version: 1
  ancla: string
  modificado: boolean
  productos: Product[]
  clientes: Customer[]
  facturas: Invoice[]
  movimientos: StockMovement[]
}

/**
 * Verifica las 6 verdades de la sección 4.4 sobre todo el estado de la demo.
 * Lanza un Error con el detalle completo si alguna invariante se rompe.
 */
export function verificarInvariantes(
  estado: DemoState,
  fechaReferenciaYmd: string = toLocalYmd()
): void {
  const errores: string[] = []
  const productIds = new Set(estado.productos.map((p) => p.id))
  const customerIds = new Set(estado.clientes.map((c) => c.id))
  const invoiceIds = new Set(estado.facturas.map((f) => f.id))

  // 1. Existencia de cada producto = suma de sus movimientos, y nunca es negativa.
  const movSumByProduct = new Map<string, number>()
  for (const m of estado.movimientos) {
    if (!productIds.has(m.productId)) {
      errores.push(`[Verdad 6] Movimiento ${m.id} apunta al producto inexistente ${m.productId}`)
      continue
    }
    if (m.type === 'SALE' && m.referenceId && !invoiceIds.has(m.referenceId)) {
      errores.push(`[Verdad 6] Movimiento ${m.id} apunta a factura inexistente ${m.referenceId}`)
    }
    movSumByProduct.set(m.productId, (movSumByProduct.get(m.productId) ?? 0) + m.quantity)
  }

  for (const p of estado.productos) {
    if (!Number.isInteger(p.currentStock) || p.currentStock < 0) {
      errores.push(`[Verdad 1] Producto ${p.id} tiene existencia inválida (${p.currentStock})`)
    }
    const movSum = movSumByProduct.get(p.id) ?? 0
    if (p.currentStock !== movSum) {
      errores.push(
        `[Verdad 1] Producto ${p.id} tiene stock ${p.currentStock}, pero sus movimientos suman ${movSum}`
      )
    }

    // 6. Sustitutos y kits apuntan a productos existentes.
    for (const subId of p.substituteIds) {
      if (!productIds.has(subId) || subId === p.id) {
        errores.push(`[Verdad 6] Producto ${p.id} tiene sustituto inválido ${subId}`)
      }
    }
    if (p.kitItems) {
      for (const kit of p.kitItems) {
        if (!productIds.has(kit.productId)) {
          errores.push(`[Verdad 6] Kit ${p.id} apunta a componente inexistente ${kit.productId}`)
        }
      }
    }
  }

  // 3 y 5. Facturas: total = pagado + saldo (no anuladas), movimientos SALE (y RETURN si anulada), y referencias.
  for (const inv of estado.facturas) {
    if (!customerIds.has(inv.customerId)) {
      errores.push(`[Verdad 6] Factura ${inv.number} apunta a cliente inexistente ${inv.customerId}`)
    }

    const expectedByProduct = new Map<string, number>()
    for (const it of inv.items) {
      if (!productIds.has(it.productId)) {
        errores.push(`[Verdad 6] Factura ${inv.number} incluye producto inexistente ${it.productId}`)
      }
      expectedByProduct.set(it.productId, (expectedByProduct.get(it.productId) ?? 0) + it.quantity)
    }

    const evalState = evaluarEstadoFactura(inv, fechaReferenciaYmd)
    if (inv.status !== 'CANCELLED') {
      if (inv.paidAmount !== evalState.paidAmount) {
        errores.push(
          `[Verdad 3] Factura ${inv.number} reporta paidAmount=${inv.paidAmount}, pero pagos reales suman ${evalState.paidAmount}`
        )
      }
      if (inv.balance < 0 || inv.total !== inv.paidAmount + inv.balance) {
        errores.push(
          `[Verdad 3] Factura ${inv.number} incumple total (${inv.total}) = pagado (${inv.paidAmount}) + saldo (${inv.balance})`
        )
      }
    }

    // Movimientos SALE con mismo número de factura
    const saleMovs = estado.movimientos.filter(
      (m) => m.type === 'SALE' && m.referenceNumber === inv.number
    )
    if (saleMovs.length === 0) {
      errores.push(`[Verdad 5] Factura ${inv.number} no tiene movimientos de inventario SALE`)
    } else {
      const movedByProduct = new Map<string, number>()
      for (const m of saleMovs) {
        movedByProduct.set(m.productId, (movedByProduct.get(m.productId) ?? 0) + Math.abs(m.quantity))
      }
      for (const [pid, qty] of expectedByProduct.entries()) {
        if ((movedByProduct.get(pid) ?? 0) !== qty) {
          errores.push(
            `[Verdad 5] Factura ${inv.number} vendió ${qty} de ${pid}, pero su Kardex SALE registró ${movedByProduct.get(pid) ?? 0}`
          )
        }
      }
    }

    if (inv.status === 'CANCELLED') {
      const returnMovs = estado.movimientos.filter(
        (m) =>
          m.type === 'RETURN' &&
          (m.referenceId === inv.id ||
            m.referenceNumber === inv.number ||
            m.referenceNumber === `ANUL-${inv.number}`)
      )
      const returnedByProduct = new Map<string, number>()
      for (const m of returnMovs) {
        returnedByProduct.set(m.productId, (returnedByProduct.get(m.productId) ?? 0) + m.quantity)
      }
      for (const [pid, qty] of expectedByProduct.entries()) {
        if ((returnedByProduct.get(pid) ?? 0) !== qty) {
          errores.push(
            `[Verdad 5] Factura anulada ${inv.number} no devolvió ${qty} de ${pid} en Kardex RETURN`
          )
        }
      }
    }

    // Verificar que ningún pago almacenado con método CREDIT sumó a paidAmount
    const realPaid = calcularPagadoReal(inv.payments)
    if (inv.status !== 'CANCELLED' && inv.paidAmount !== realPaid) {
      errores.push(`[Verdad 3] Factura ${inv.number} contó método no pagado en paidAmount`)
    }
  }

  // 2. Deuda de cada cliente = suma de saldos de sus facturas no anuladas.
  let sumaDeudaClientes = 0
  for (const c of estado.clientes) {
    const deudaReal = calcularDeudaCliente(c.id, estado.facturas)
    if (c.usedCredit !== deudaReal) {
      errores.push(
        `[Verdad 2] Cliente ${c.id} (${c.name}) reporta deuda ${c.usedCredit}, pero sus facturas suman ${deudaReal}`
      )
    }
    if (c.id === WALK_IN_CUSTOMER_ID && (c.usedCredit !== 0 || c.creditLimit !== 0)) {
      errores.push('[Verdad 2] Cliente de mostrador no puede tener cupo ni deuda')
    }
    sumaDeudaClientes += deudaReal
  }

  // 4. Total de cartera consistente entre clientes y facturas abiertas.
  const totalCartera = calcularTotalCartera(estado.facturas)
  if (sumaDeudaClientes !== totalCartera) {
    errores.push(
      `[Verdad 4] Cartera total (${totalCartera}) difiere de la deuda acumulada de clientes (${sumaDeudaClientes})`
    )
  }

  if (errores.length > 0) {
    throw new Error(`Invariantes violadas (${errores.length}):\n- ${errores.join('\n- ')}`)
  }
}
