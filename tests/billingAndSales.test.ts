import { describe, it, expect, beforeEach } from 'vitest'
import { usePosCartStore } from '../src/stores/posCartStore'
import { productRepository, customerRepository } from '../src/data/repositories'
import { calcularVenta } from '../src/domain'

describe('Fase 3 — Ventas, Facturación POS y Cartera', () => {
  beforeEach(() => {
    usePosCartStore.getState().clearCart()
  })

  it('debe calcular subtotal, descuentos, IVA (19%) y total correctamente en el carrito POS', async () => {
    const products = await productRepository.getAll()
    const p1 = products[0]!
    const p2 = products[1]!

    const store = usePosCartStore.getState()

    // Agregar 2 unidades de p1 y 1 unidad de p2
    store.addItem(p1, 2)
    store.addItem(p2, 1)

    const expectedSubtotal = 2 * p1.publicPrice + 1 * p2.publicPrice
    expect(usePosCartStore.getState().getSubtotal()).toBe(expectedSubtotal)

    // Aplicar 10% de descuento en la primera línea
    usePosCartStore.getState().updateDiscount(p1.id, 10)
    const lineDiscount = Math.round(2 * p1.publicPrice * 0.10)
    expect(Math.round(usePosCartStore.getState().getItemDiscountTotal())).toBe(lineDiscount)

    // Aplicar 5% de descuento global a la venta
    usePosCartStore.getState().setGlobalDiscountPct(5)
    const baseForGlobal = expectedSubtotal - lineDiscount
    const globalDiscount = Math.round(baseForGlobal * 0.05)
    const totalDiscount = lineDiscount + globalDiscount
    expect(Math.round(usePosCartStore.getState().getTotalDiscount())).toBe(totalDiscount)

    // Verificar IVA (19%) y total con la regla única del dominio
    const expected = calcularVenta(
      [
        { quantity: 2, unitPrice: p1.publicPrice, discountPercentage: 10 },
        { quantity: 1, unitPrice: p2.publicPrice, discountPercentage: 0 },
      ],
      5
    )
    expect(usePosCartStore.getState().getTaxAmount()).toBe(expected.ivaTotal)
    expect(usePosCartStore.getState().getTotal()).toBe(expected.total)
  })

  it('debe aplicar tarifa mayorista automáticamente cuando se selecciona un cliente con categoría WHOLESALE', async () => {
    const customers = await customerRepository.getAll()
    const wholesaleCustomer = customers.find((c) => c.priceTier === 'WHOLESALE')
    expect(wholesaleCustomer).toBeDefined()

    const products = await productRepository.getAll()
    const prod = products[0]!

    const store = usePosCartStore.getState()
    store.setSelectedCustomer(wholesaleCustomer!)
    store.addItem(prod, 1)

    const cartItem = usePosCartStore.getState().items[0]!
    expect(cartItem.unitPrice).toBe(prod.wholesalePrice)
    expect(cartItem.unitPrice).toBeLessThanOrEqual(prod.publicPrice)
  })

  it('no debe permitir superar el stock disponible en bodega al incrementar cantidad', async () => {
    const products = await productRepository.getAll()
    const prod = products.find((p) => p.currentStock > 0 && p.currentStock <= 5)!
    expect(prod).toBeDefined()

    const store = usePosCartStore.getState()
    store.addItem(prod, 1)

    // Intentar subir la cantidad por encima del stock físico
    store.updateQuantity(prod.id, prod.currentStock + 50)
    const item = usePosCartStore.getState().items[0]!
    expect(item.quantity).toBe(prod.currentStock)
  })

  it('debe pausar una venta en espera (parked sale) y permitir reanudarla posteriormente', async () => {
    const products = await productRepository.getAll()
    const prod = products[0]!

    const store = usePosCartStore.getState()
    store.addItem(prod, 2)
    expect(usePosCartStore.getState().items.length).toBe(1)

    // Pausar la venta
    const parkedSuccess = store.parkCurrentSale('Venta en espera de prueba')
    expect(parkedSuccess).toBe(true)
    expect(usePosCartStore.getState().items.length).toBe(0)
    expect(usePosCartStore.getState().parkedSales.length).toBe(1)

    // Reanudar la venta
    const parkedId = usePosCartStore.getState().parkedSales[0]!.id
    store.resumeParkedSale(parkedId)
    expect(usePosCartStore.getState().items.length).toBe(1)
    expect(usePosCartStore.getState().items[0]!.quantity).toBe(2)
    expect(usePosCartStore.getState().parkedSales.length).toBe(0)
  })
})
