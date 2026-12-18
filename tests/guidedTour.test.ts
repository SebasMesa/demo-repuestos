import { describe, it, expect } from 'vitest'
import { generateDemoState } from '@/data/seed/generate-demo-state'
import { DemoStateStore } from '@/data/storage/demo-storage'
import { MockInvoiceRepository } from '@/data/repositories/mock/mock-invoice-repository'
import {
  evaluarPruebaGuiada,
  GUIDED_CUSTOMER_ID,
  GUIDED_PRODUCT_ID,
  PORTFOLIO_URL,
  WHATSAPP_CONTACT_URL,
  addCalendarDaysYmd,
  ymdToMiddayIso,
} from '@/domain'

function createTestEnv() {
  const store = new DemoStateStore({
    storage: null,
    getTodayYmd: () => '2026-12-17',
    delayMs: 0,
    verifyInvariants: true,
  })
  const invoiceRepo = new MockInvoiceRepository(store)
  return { store, invoiceRepo }
}

describe('Dominio · Prueba guiada en un minuto (Sección 7.4)', () => {
  it('mantiene los 4 pasos sin completar en estado inicial aunque el usuario visite Inventario y Cartera', () => {
    const state = generateDemoState('2026-12-17')
    const result = evaluarPruebaGuiada({
      invoices: state.facturas,
      products: state.productos,
      visits: {
        visitedInventoryAfterSale: true,
        visitedReceivablesAfterSale: true,
      },
    })

    expect(result.completedCount).toBe(0)
    expect(result.allCompleted).toBe(false)
    expect(result.qualifyingInvoice).toBeNull()
  })

  it('no marca el paso 1 si la venta de 2 filtros a Taller Los Cedros fue de contado', async () => {
    const { store, invoiceRepo } = createTestEnv()
    const prod = store.getSnapshot().productos.find((p) => p.id === GUIDED_PRODUCT_ID)!

    await invoiceRepo.create(
      {
        customerId: GUIDED_CUSTOMER_ID,
        items: [
          {
            productId: prod.id,
            quantity: 2,
            unitPrice: prod.wholesalePrice,
            discountPercentage: 12,
          },
        ],
        payments: [{ method: 'CASH', amount: 79_587 }],
      },
      'usr_admin_01',
      'Admin de la demo'
    )

    const snap = store.getSnapshot()
    const res = evaluarPruebaGuiada({
      invoices: snap.facturas,
      products: snap.productos,
      visits: { visitedInventoryAfterSale: true, visitedReceivablesAfterSale: true },
    })

    expect(res.completedCount).toBe(0)
    expect(res.steps[0]?.done).toBe(false)
  })

  it('marca los 4 pasos en orden exacto al vender 2 filtros a crédito, revisar inventario, cartera y registrar un abono de $ 40.000', async () => {
    const { store, invoiceRepo } = createTestEnv()
    const prodBefore = store.getSnapshot().productos.find((p) => p.id === GUIDED_PRODUCT_ID)!
    expect(prodBefore.currentStock).toBe(48)

    // Paso 1: venta a crédito de 2 filtros a Taller Los Cedros -> $ 79.587 y stock baja 48 -> 46
    const created = await invoiceRepo.create(
      {
        customerId: GUIDED_CUSTOMER_ID,
        items: [
          {
            productId: prodBefore.id,
            quantity: 2,
            unitPrice: prodBefore.wholesalePrice,
            discountPercentage: 12,
          },
        ],
        payments: [],
        dueDate: ymdToMiddayIso(addCalendarDaysYmd('2026-12-17', 30)),
      },
      'usr_admin_01',
      'Admin de la demo'
    )

    expect(created.total).toBe(79_587)
    expect(created.balance).toBe(79_587)

    let snap = store.getSnapshot()
    expect(snap.productos.find((p) => p.id === GUIDED_PRODUCT_ID)!.currentStock).toBe(46)

    // Solo paso 1 completo antes de abrir Inventario y Cartera
    const afterStep1 = evaluarPruebaGuiada({
      invoices: snap.facturas,
      products: snap.productos,
      visits: { visitedInventoryAfterSale: false, visitedReceivablesAfterSale: false },
    })
    expect(afterStep1.completedCount).toBe(1)
    expect(afterStep1.steps.map((s) => s.done)).toEqual([true, false, false, false])

    // Paso 2: abrir Inventario después de la venta
    const afterStep2 = evaluarPruebaGuiada({
      invoices: snap.facturas,
      products: snap.productos,
      visits: { visitedInventoryAfterSale: true, visitedReceivablesAfterSale: false },
    })
    expect(afterStep2.completedCount).toBe(2)
    expect(afterStep2.steps.map((s) => s.done)).toEqual([true, true, false, false])
    expect(afterStep2.steps[1]?.evidence).toBe('FIL-NOR-001: 46 uds')

    // Paso 3: abrir Cartera después de la venta
    const afterStep3 = evaluarPruebaGuiada({
      invoices: snap.facturas,
      products: snap.productos,
      visits: { visitedInventoryAfterSale: true, visitedReceivablesAfterSale: true },
    })
    expect(afterStep3.completedCount).toBe(3)
    expect(afterStep3.steps.map((s) => s.done)).toEqual([true, true, true, false])

    // Paso 4: abono de $ 40.000 -> saldo $ 39.587
    const updated = await invoiceRepo.addPayment(created.id, {
      amount: 40_000,
      method: 'TRANSFER',
      reference: 'TR-A4',
      userId: 'usr_admin_01',
      userName: 'Admin de la demo',
    })
    expect(updated.balance).toBe(39_587)

    snap = store.getSnapshot()
    const afterStep4 = evaluarPruebaGuiada({
      invoices: snap.facturas,
      products: snap.productos,
      visits: { visitedInventoryAfterSale: true, visitedReceivablesAfterSale: true },
    })
    expect(afterStep4.completedCount).toBe(4)
    expect(afterStep4.allCompleted).toBe(true)
  })

  it('conserva los enlaces exactos del portafolio y de WhatsApp codificado (Sección 7.4)', () => {
    expect(PORTFOLIO_URL).toBe('https://sebasmesa.github.io/portafolio/')
    expect(WHATSAPP_CONTACT_URL).toBe(
      'https://wa.me/573127490977?text=Hola%20Sebastian%2C%20prob%C3%A9%20la%20demo%20de%20repuestos%20y%20quiero%20algo%20parecido%20para%20mi%20negocio.'
    )
  })
})
