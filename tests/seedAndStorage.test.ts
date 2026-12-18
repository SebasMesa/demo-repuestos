import { describe, it, expect, vi, afterEach } from 'vitest'
import { generateDemoState } from '@/data/seed/generate-demo-state'
import { mulberry32, randInt } from '@/data/seed/prng'
import {
  DEMO_STORAGE_KEY,
  DemoStateStore,
} from '@/data/storage/demo-storage'
import { createDemoRepositories } from '@/data/repositories'
import { simulateLatency, DEFAULT_DEMO_DELAY_MS } from '@/data/repositories/mock/delay'
import { usePosCartStore } from '@/stores/posCartStore'
import {
  calcularDeudaCliente,
  calcularTotalCartera,
  diffCalendarDays,
  verificarInvariantes,
  WALK_IN_CUSTOMER_ID,
} from '@/domain'

class MemoryStorage implements Storage {
  private map = new Map<string, string>()

  get length(): number {
    return this.map.size
  }

  clear(): void {
    this.map.clear()
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) ?? null) : null
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null
  }

  removeItem(key: string): void {
    this.map.delete(key)
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value)
  }
}

class BrokenStorage implements Storage {
  get length(): number {
    return 0
  }
  clear(): void {
    throw new Error('SecurityError')
  }
  getItem(): string | null {
    throw new Error('SecurityError')
  }
  key(): string | null {
    return null
  }
  removeItem(): void {
    throw new Error('SecurityError')
  }
  setItem(): void {
    throw new Error('QuotaExceededError')
  }
}

afterEach(() => {
  vi.useRealTimers()
  usePosCartStore.getState().clearCart()
})

describe('Semilla determinista (Sección 5)', () => {
  const ANCHOR = '2026-12-17'

  it('produce exactamente el mismo estado para la misma fecha ancla', () => {
    const a = generateDemoState(ANCHOR)
    const b = generateDemoState(ANCHOR)
    expect(a).toEqual(b)
  })

  it('cumple reglas de catálogo, precios, existencias, OEM y cero referencias rotas (F19)', () => {
    const state = generateDemoState(ANCHOR)
    expect(state.productos.length).toBe(65)

    const prod01 = state.productos.find((p) => p.id === 'prod_01')!
    expect(prod01.publicPrice).toBe(46_000)
    expect(prod01.wholesalePrice).toBe(38_000)
    expect(prod01.currentStock).toBe(48)

    const lowCount = state.productos.filter((p) => p.currentStock > 0 && p.currentStock <= p.minStock).length
    const outCount = state.productos.filter((p) => p.currentStock === 0).length
    expect(lowCount).toBeGreaterThanOrEqual(8)
    expect(lowCount).toBeLessThanOrEqual(12)
    expect(outCount).toBeGreaterThanOrEqual(3)
    expect(outCount).toBeLessThanOrEqual(6)

    const ids = new Set(state.productos.map((p) => p.id))
    for (const p of state.productos) {
      expect(p.oemCode).toMatch(/^OEM-\d{4}$/)
      expect(p.images).toEqual([])
      for (const subId of p.substituteIds) {
        expect(ids.has(subId)).toBe(true)
      }
      if (p.kitItems) {
        for (const kit of p.kitItems) {
          expect(ids.has(kit.productId)).toBe(true)
        }
      }
    }

    const walkIn = state.clientes.find((c) => c.id === WALK_IN_CUSTOMER_ID)
    expect(walkIn).toBeDefined()
    expect(walkIn?.creditLimit).toBe(0)
    expect(state.clientes.length).toBe(16)
    expect(state.clientes.find((c) => c.id === 'cust_01')?.name).toBe('Taller Los Cedros')
  })

  it('genera 120 facturas en 6 meses sin domingos y 14 abiertas con los tramos de mora exactos', () => {
    const state = generateDemoState(ANCHOR)
    expect(state.facturas.length).toBe(120)

    for (const inv of state.facturas) {
      const ymd = inv.issueDate.slice(0, 10)
      const dayOfWeek = new Date(`${ymd}T15:00:00.000Z`).getUTCDay()
      expect(dayOfWeek).not.toBe(0) // Nunca en domingo
      expect(diffCalendarDays(ymd, ANCHOR)).toBeGreaterThanOrEqual(0)
      expect(diffCalendarDays(ymd, ANCHOR)).toBeLessThanOrEqual(183)
    }

    const open = state.facturas.filter((i) => i.status !== 'CANCELLED' && i.balance > 0)
    expect(open.length).toBe(14)

    let alDia = 0
    let porVencer = 0
    let mora1a30 = 0
    let mora31a60 = 0
    let moraMas60 = 0

    for (const inv of open) {
      const dueYmd = inv.dueDate.slice(0, 10)
      const daysRemaining = diffCalendarDays(ANCHOR, dueYmd)
      if (daysRemaining > 7) alDia++
      else if (daysRemaining >= 0) porVencer++
      else {
        const overdue = Math.abs(daysRemaining)
        if (overdue <= 30) mora1a30++
        else if (overdue <= 60) mora31a60++
        else moraMas60++
      }
    }

    expect(alDia).toBe(6)
    expect(porVencer).toBe(3)
    expect(mora1a30).toBe(2)
    expect(mora31a60).toBe(2)
    expect(moraMas60).toBe(1)

    const uniqueDebtors = new Set(open.map((i) => i.customerId))
    expect(uniqueDebtors.size).toBeGreaterThanOrEqual(8)

    const cust01Open = open.filter((i) => i.customerId === 'cust_01')
    expect(cust01Open.length).toBe(1)
    expect(diffCalendarDays(ANCHOR, cust01Open[0]!.dueDate.slice(0, 10))).toBeGreaterThan(7)

    const cust01 = state.clientes.find((c) => c.id === 'cust_01')!
    expect(cust01.creditLimit - cust01.usedCredit).toBeGreaterThan(20_000_000)

    expect(() => verificarInvariantes(state, ANCHOR)).not.toThrow()
  })
})

describe('Almacenamiento, persistencia y reglas en repositorios (Sección 6 y fallos F1–F19)', () => {
  const ANCHOR = '2026-12-17'

  it('usa 120 ms fijos por operación de repositorio', async () => {
    vi.useFakeTimers()
    expect(DEFAULT_DEMO_DELAY_MS).toBe(120)
    let resolved = false
    const p = simulateLatency().then(() => {
      resolved = true
    })
    await vi.advanceTimersByTimeAsync(119)
    expect(resolved).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(resolved).toBe(true)
    await p
  })

  it('persiste ventas y abonos tras recarga simulada en demo-repuestos:v1 (F4)', async () => {
    const storage = new MemoryStorage()
    const store1 = new DemoStateStore({ storage, getTodayYmd: () => ANCHOR, delayMs: 0 })
    const repos1 = createDemoRepositories(store1)

    // Venta de 2 filtros prod_01 a crédito a cust_01 (caso exacto $ 79.587)
    const created = await repos1.invoiceRepository.create(
      {
        customerId: 'cust_01',
        items: [{ productId: 'prod_01', quantity: 2, unitPrice: 38_000, discountPercentage: 12 }],
        payments: [],
      },
      'usr_seller_01',
      'Vendedor de la demo'
    )
    expect(created.total).toBe(79_587)
    expect(created.balance).toBe(79_587)

    await repos1.invoiceRepository.addPayment(created.id, {
      amount: 40_000,
      method: 'CASH',
      userId: 'usr_seller_01',
      userName: 'Vendedor de la demo',
    })

    // Simular recarga: nueva instancia de DemoStateStore leyendo el mismo storage
    const store2 = new DemoStateStore({ storage, getTodayYmd: () => ANCHOR, delayMs: 0 })
    const repos2 = createDemoRepositories(store2)

    const prod01 = await repos2.productRepository.getById('prod_01')
    expect(prod01?.currentStock).toBe(46)

    const reloadedInv = await repos2.invoiceRepository.getById(created.id)
    expect(reloadedInv?.paidAmount).toBe(40_000)
    expect(reloadedInv?.balance).toBe(39_587)
    expect(reloadedInv?.status).toBe('PARTIAL')

    const cust01Invoices = await repos2.customerRepository.getCustomerInvoices('cust_01')
    expect(cust01Invoices.some((i) => i.id === created.id)).toBe(true) // F9
  })

  it('regenera cuando el JSON está dañado o cambia el día (0 días sin cambios / 7 días con cambios) y tolera localStorage bloqueado', () => {
    const storage = new MemoryStorage()
    storage.setItem(DEMO_STORAGE_KEY, '{"version":1,"corrupto":true}')

    const storeCorrupt = new DemoStateStore({ storage, getTodayYmd: () => ANCHOR, delayMs: 0 })
    const snap = storeCorrupt.getSnapshot()
    expect(snap.facturas.length).toBe(120)
    expect(storeCorrupt.getNotice()).toMatch(/dañados|reinici/i)

    // Día siguiente sin modificaciones -> regenera con fecha nueva
    const storeNextDay = new DemoStateStore({ storage, getTodayYmd: () => '2026-12-18', delayMs: 0 })
    expect(storeNextDay.getSnapshot().ancla).toBe('2026-12-18')

    // Con modificaciones: dura 6 días y regenera al día 7
    storeNextDay.mutate((draft) => {
      draft.clientes[0]!.phone = '300 999 0001'
    })
    const storeDay6 = new DemoStateStore({ storage, getTodayYmd: () => '2026-12-24', delayMs: 0 })
    expect(storeDay6.getSnapshot().ancla).toBe('2026-12-18')
    expect(storeDay6.getSnapshot().clientes[0]!.phone).toBe('300 999 0001')

    const storeDay7 = new DemoStateStore({ storage, getTodayYmd: () => '2026-12-25', delayMs: 0 })
    expect(storeDay7.getSnapshot().ancla).toBe('2026-12-25')
    expect(storeDay7.getSnapshot().modificado).toBe(false)

    // Storage bloqueado -> opera en memoria y avisa
    const storeBlocked = new DemoStateStore({
      storage: new BrokenStorage(),
      getTodayYmd: () => ANCHOR,
      delayMs: 0,
    })
    expect(storeBlocked.getSnapshot().productos.length).toBe(65)
    expect(storeBlocked.getNotice()).toMatch(/memoria|guardado/i)
  })

  it('corrige F1, F2, F6, F11, F12, F13, F18 y bug de descuento al pasar de cust_01 a mostrador', async () => {
    const storage = new MemoryStorage()
    const store = new DemoStateStore({ storage, getTodayYmd: () => ANCHOR, delayMs: 0 })
    const { productRepository, customerRepository, invoiceRepository } = createDemoRepositories(store)

    // F1: vender al cliente de mostrador funciona de contado y rechaza crédito
    const walkInInvoice = await invoiceRepository.create(
      {
        customerId: WALK_IN_CUSTOMER_ID,
        items: [{ productId: 'prod_01', quantity: 1, unitPrice: 46_000 }],
        payments: [{ method: 'CASH', amount: 54_740 }],
      },
      'usr_seller_01',
      'Vendedor de la demo'
    )
    expect(walkInInvoice.total).toBe(54_740)
    expect(walkInInvoice.status).toBe('PAID')

    await expect(
      invoiceRepository.create(
        {
          customerId: WALK_IN_CUSTOMER_ID,
          items: [{ productId: 'prod_01', quantity: 1, unitPrice: 46_000 }],
          payments: [],
        },
        'usr_seller_01',
        'Vendedor de la demo'
      )
    ).rejects.toThrow()

    // F2 + sincronización posCartStore: descuento global 10% coincide exactamente ($ 35.814)
    const prod01 = (await productRepository.getById('prod_01'))!
    const cust01 = (await customerRepository.getById('cust_01'))!
    const cart = usePosCartStore.getState()
    cart.setSelectedCustomer(cust01)
    cart.addItem(prod01, 1)
    cart.setGlobalDiscountPct(10)
    expect(usePosCartStore.getState().getTotal()).toBe(35_814)

    // Cambiar de cust_01 (12%) a Mostrador (null) limpia el descuento de línea
    cart.setSelectedCustomer(null)
    expect(usePosCartStore.getState().items[0]!.discountPct).toBe(0)
    expect(usePosCartStore.getState().items[0]!.unitPrice).toBe(46_000)

    const invWithGlobal = await invoiceRepository.create(
      {
        customerId: 'cust_01',
        items: [{ productId: 'prod_01', quantity: 1, unitPrice: 38_000, discountPercentage: 12 }],
        globalDiscountPct: 10,
        payments: [{ method: 'CASH', amount: 35_814 }],
      },
      'usr_seller_01',
      'Vendedor de la demo'
    )
    expect(invWithGlobal.total).toBe(35_814)
    expect(invWithGlobal.subtotal).toBe(30_096)
    expect(invWithGlobal.taxAmount).toBe(5_718)

    // F11: método CREDIT no cuenta como pagado
    const invCreditMethod = await invoiceRepository.create(
      {
        customerId: 'cust_01',
        items: [{ productId: 'prod_01', quantity: 1, unitPrice: 38_000, discountPercentage: 12 }],
        payments: [{ method: 'CREDIT', amount: 39_794 }],
      },
      'usr_seller_01',
      'Vendedor de la demo'
    )
    expect(invCreditMethod.paidAmount).toBe(0)
    expect(invCreditMethod.balance).toBe(39_794)
    expect(invCreditMethod.status).toBe('PENDING')

    // F12: rechazar venta por encima del cupo
    await expect(
      invoiceRepository.create(
        {
          customerId: 'cust_01',
          items: [{ productId: 'prod_30', quantity: 15, unitPrice: 1_980_000 }],
          payments: [],
        },
        'usr_seller_01',
        'Vendedor de la demo'
      )
    ).rejects.toThrow()

    // F13: anular genera RETURN y NO toca averageCost
    const prodBeforeCancel = (await productRepository.getById('prod_01'))!
    const avgBefore = prodBeforeCancel.averageCost
    const lastCostBefore = prodBeforeCancel.lastPurchaseCost
    const cancelled = await invoiceRepository.cancel(
      invCreditMethod.id,
      'Error de pedido',
      'usr_admin_01',
      'Admin de la demo'
    )
    expect(cancelled.status).toBe('CANCELLED')
    const prodAfterCancel = (await productRepository.getById('prod_01'))!
    expect(prodAfterCancel.averageCost).toBe(avgBefore)
    expect(prodAfterCancel.lastPurchaseCost).toBe(lastCostBefore)
    const movs = await productRepository.getMovementHistory('prod_01')
    expect(movs[0]!.type).toBe('RETURN')

    // F6: deuda del cliente = suma de saldos abiertos
    const custAfter = (await customerRepository.getById('cust_01'))!
    const allInvs = await invoiceRepository.getAll()
    expect(custAfter.usedCredit).toBe(calcularDeudaCliente('cust_01', allInvs))

    // F18: mutar objeto devuelto no corrompe estado interno
    const snapshotList = await productRepository.getAll()
    snapshotList[0]!.currentStock = 99999
    const fresh = await productRepository.getById(snapshotList[0]!.id)
    expect(fresh?.currentStock).not.toBe(99999)

    // 4.3: abono rechazado si excede saldo o es <= 0; anulación bloqueada si ya tiene abonos; reset restaura
    const mixedInv = await invoiceRepository.create(
      {
        customerId: 'cust_01',
        items: [{ productId: 'prod_01', quantity: 1, unitPrice: 38_000, discountPercentage: 12 }],
        payments: [{ method: 'CASH', amount: 20_000 }],
      },
      'usr_seller_01',
      'Vendedor de la demo'
    )
    expect(mixedInv.paidAmount).toBe(20_000)
    expect(mixedInv.balance).toBe(19_794)
    expect(mixedInv.status).toBe('PARTIAL')

    await expect(
      invoiceRepository.addPayment(mixedInv.id, {
        amount: 0,
        method: 'CASH',
        userId: 'usr_seller_01',
        userName: 'Vendedor de la demo',
      })
    ).rejects.toThrow()
    await expect(
      invoiceRepository.addPayment(mixedInv.id, {
        amount: 20_000,
        method: 'CASH',
        userId: 'usr_seller_01',
        userName: 'Vendedor de la demo',
      })
    ).rejects.toThrow()
    await expect(
      invoiceRepository.cancel(mixedInv.id, 'Intento inválido', 'usr_admin_01', 'Admin de la demo')
    ).rejects.toThrow(/abonos/i)

    const resetSnap = store.reset(ANCHOR)
    expect(resetSnap.modificado).toBe(false)
    expect(resetSnap.productos.find((p) => p.id === 'prod_01')?.currentStock).toBe(48)
  })

  it('mantiene las 6 verdades intactas después de 200 operaciones aleatorias con semilla fija', async () => {
    const storage = new MemoryStorage()
    const store = new DemoStateStore({ storage, getTodayYmd: () => ANCHOR, delayMs: 0 })
    const { productRepository, customerRepository, invoiceRepository } = createDemoRepositories(store)
    const rng = mulberry32(987654321)

    for (let step = 0; step < 200; step++) {
      const action = randInt(rng, 0, 9)
      const products = await productRepository.getAll()
      const customers = await customerRepository.getAll()
      const invoices = await invoiceRepository.getAll()

      if (action <= 4) {
        // Venta (contado, crédito o mixta)
        const cust = customers[randInt(rng, 0, customers.length - 1)]!
        const available = products.filter((p) => p.currentStock > 0)
        if (available.length === 0) continue
        const prod = available[randInt(rng, 0, available.length - 1)]!
        const qty = randInt(rng, 1, Math.min(3, prod.currentStock))
        const unitPrice = cust.priceTier === 'WHOLESALE' ? prod.wholesalePrice : prod.publicPrice
        const globalPct = action === 1 ? 10 : 0
        const mode = randInt(rng, 0, 2) // 0 contado, 1 crédito, 2 mixto

        const preview = await import('@/domain').then((d) =>
          d.calcularVenta(
            [{ quantity: qty, unitPrice, discountPercentage: cust.discountPercentage }],
            globalPct
          )
        )

        const payments =
          mode === 0
            ? [{ method: 'CASH' as const, amount: preview.total }]
            : mode === 1
            ? []
            : [{ method: 'TRANSFER' as const, amount: Math.floor(preview.total / 2) }]

        try {
          await invoiceRepository.create(
            {
              customerId: cust.id,
              items: [{ productId: prod.id, quantity: qty, unitPrice, discountPercentage: cust.discountPercentage }],
              globalDiscountPct: globalPct,
              payments,
            },
            'usr_seller_01',
            'Vendedor de la demo'
          )
        } catch {
          // Rechazo esperado (p. ej. mostrador a crédito o cupo excedido)
        }
      } else if (action <= 7) {
        // Abono a factura abierta
        const open = invoices.filter((i) => i.status !== 'CANCELLED' && i.balance > 0)
        if (open.length === 0) continue
        const inv = open[randInt(rng, 0, open.length - 1)]!
        const payAmt = randInt(rng, 1, inv.balance)
        await invoiceRepository.addPayment(inv.id, {
          amount: payAmt,
          method: action === 5 ? 'CASH' : 'TRANSFER',
          userId: 'usr_seller_01',
          userName: 'Vendedor de la demo',
        })
      } else if (action === 8) {
        // Anulación de factura sin abonos
        const cancellable = invoices.filter((i) => i.status !== 'CANCELLED' && i.paidAmount === 0)
        if (cancellable.length > 0) {
          const inv = cancellable[randInt(rng, 0, cancellable.length - 1)]!
          await invoiceRepository.cancel(inv.id, 'Prueba de estrés', 'usr_admin_01', 'Admin de la demo')
        }
      } else {
        // Ajuste de stock
        const prod = products[randInt(rng, 0, products.length - 1)]!
        const delta = randInt(rng, -2, 5)
        if (delta !== 0 && prod.currentStock + delta >= 0) {
          await productRepository.adjustStock(prod.id, {
            quantityChange: delta,
            reason: delta > 0 ? 'AUDIT_SURPLUS' : 'PHYSICAL_INVENTORY',
            justification: 'Conteo aleatorio de estrés',
            userId: 'usr_admin_01',
            userName: 'Admin de la demo',
          })
        }
      }
    }

    const finalState = store.getSnapshot()
    expect(() => verificarInvariantes(finalState, ANCHOR)).not.toThrow()
    const receivables = await invoiceRepository.getReceivables()
    expect(calcularTotalCartera(finalState.facturas)).toBe(
      receivables.reduce((s, r) => s + r.balance, 0)
    )
  })
})
