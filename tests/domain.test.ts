import { describe, it, expect } from 'vitest'
import {
  calcularVenta,
  calcularPagadoReal,
  evaluarEstadoFactura,
  calcularDeudaCliente,
  calcularTotalCartera,
  validarVentaCredito,
  validarAbono,
  validarAnulacion,
  verificarInvariantes,
  WALK_IN_CUSTOMER_ID,
  DEMO_BUSINESS_ID,
  INVOICE_STATUS_LABELS,
  productoEsCompatibleConVehiculo,
  obtenerSustitutosDisponibles,
  generarMensajeCobro,
  type DemoState,
} from '@/domain'
import type { Customer } from '@/data/schema/customer'
import type { Invoice } from '@/data/schema/invoice'
import type { Product } from '@/data/schema/product'
import type { StockMovement } from '@/data/schema/stock-movement'

function makeCustomer(overrides: Partial<Customer> = {}): Customer {
  return {
    id: 'cust_01',
    businessId: DEMO_BUSINESS_ID,
    docNumber: '000.000.001-0',
    docType: 'NIT',
    name: 'Taller Los Cedros',
    contactPerson: 'Contacto 01',
    email: 'cliente01@example.com',
    phone: '300 000 0001',
    city: 'Ciudad de Ejemplo',
    address: 'Calle de Ejemplo 101',
    segment: 'WORKSHOP',
    discountPercentage: 12,
    priceTier: 'WHOLESALE',
    creditLimit: 25_000_000,
    usedCredit: 0,
    creditGraceDays: 30,
    fleet: [],
    internalNotes: [],
    createdAt: '2026-12-01T15:00:00.000Z',
    updatedAt: '2026-12-01T15:00:00.000Z',
    ...overrides,
  }
}

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'prod_01',
    businessId: DEMO_BUSINESS_ID,
    sku: 'FIL-NOR-001',
    oemCode: 'OEM-0001',
    technicalName: 'Filtro de Aceite Blindado Norvel P3314',
    brand: 'Norvel',
    category: 'FILTERS',
    compatibleModels: ['Chevrolet D-Max'],
    location: { rack: 'R-01', shelf: 'F-01', level: 'N-02', bin: 'G-04' },
    averageCost: 28_500,
    lastPurchaseCost: 29_000,
    publicPrice: 46_000,
    wholesalePrice: 38_000,
    currentStock: 48,
    minStock: 15,
    maxStock: 80,
    healthStatus: 'HEALTHY',
    images: [],
    substituteIds: [],
    isKit: false,
    isSerialized: false,
    createdAt: '2026-06-01T15:00:00.000Z',
    updatedAt: '2026-06-01T15:00:00.000Z',
    ...overrides,
  }
}

function makeInvoice(overrides: Partial<Invoice> = {}): Invoice {
  return {
    id: 'inv_0001',
    businessId: DEMO_BUSINESS_ID,
    number: 'FAC-0001',
    customerId: 'cust_01',
    customerName: 'Taller Los Cedros',
    customerDocNumber: '000.000.001-0',
    sellerId: 'usr_seller_01',
    sellerName: 'Vendedor de la demo',
    issueDate: '2026-12-01T15:00:00.000Z',
    dueDate: '2026-12-31T15:00:00.000Z',
    items: [
      {
        id: 'item_1',
        productId: 'prod_01',
        sku: 'FIL-NOR-001',
        name: 'Filtro de Aceite Blindado Norvel P3314',
        quantity: 1,
        unitPrice: 38_000,
        unitCost: 28_500,
        discountPercentage: 12,
        discountAmount: 4_560,
        taxRate: 0.19,
        taxAmount: 6_354,
        subtotal: 33_440,
        total: 39_794,
      },
    ],
    subtotal: 33_440,
    totalDiscount: 4_560,
    taxRate: 0.19,
    taxAmount: 6_354,
    total: 39_794,
    payments: [],
    paidAmount: 0,
    balance: 39_794,
    status: 'PENDING',
    isOverdue: false,
    daysOverdue: 0,
    createdAt: '2026-12-01T15:00:00.000Z',
    updatedAt: '2026-12-01T15:00:00.000Z',
    ...overrides,
  }
}

describe('Dominio · calcularVenta (Secciones 4.1 y 4.2)', () => {
  it('caso 1: Mostrador, 1 unidad de prod_01 → Base 46.000, IVA 8.740, Total 54.740', () => {
    const res = calcularVenta([{ quantity: 1, unitPrice: 46_000, discountPercentage: 0 }], 0)
    expect(res.baseFinalTotal).toBe(46_000)
    expect(res.ivaTotal).toBe(8_740)
    expect(res.total).toBe(54_740)
  })

  it('caso 2: cust_01, 1 unidad de prod_01 → Base 33.440, IVA 6.354, Total 39.794', () => {
    const res = calcularVenta([{ quantity: 1, unitPrice: 38_000, discountPercentage: 12 }], 0)
    expect(res.baseFinalTotal).toBe(33_440)
    expect(res.ivaTotal).toBe(6_354)
    expect(res.total).toBe(39_794)
  })

  it('caso 3: cust_01, 1 unidad, 10 % global → Base 30.096, IVA 5.718, Total 35.814', () => {
    const res = calcularVenta([{ quantity: 1, unitPrice: 38_000, discountPercentage: 12 }], 10)
    expect(res.baseFinalTotal).toBe(30_096)
    expect(res.ivaTotal).toBe(5_718)
    expect(res.total).toBe(35_814)
  })

  it('caso 4: cust_01, 2 unidades → Base 66.880, IVA 12.707, Total 79.587', () => {
    const res = calcularVenta([{ quantity: 2, unitPrice: 38_000, discountPercentage: 12 }], 0)
    expect(res.baseFinalTotal).toBe(66_880)
    expect(res.ivaTotal).toBe(12_707)
    expect(res.total).toBe(79_587)
  })

  it('caso 5: cust_01, 2 unidades, 10 % global → Base 60.192, IVA 11.436, Total 71.628', () => {
    const res = calcularVenta([{ quantity: 2, unitPrice: 38_000, discountPercentage: 12 }], 10)
    expect(res.baseFinalTotal).toBe(60_192)
    expect(res.ivaTotal).toBe(11_436)
    expect(res.total).toBe(71_628)
  })

  it('reparte los pesos sobrantes del descuento global por mayor residuo sin perder ni un peso', () => {
    // 3 líneas iguales con base 101 cada una (suma = 303), descuento global 10% -> round(30.3) = 30
    // cada línea recibe 9 + 1 peso extra? 30 * 101 / 303 = 10 exacto.
    // Usemos bases 10, 10, 10 (suma 30) y 5% global -> round(1.5) = 2 pesos a repartir entre 3 líneas:
    // cuota exacta por línea = 2 * 10 / 30 = 0.666... -> floor = 0, residuo = 20/30 en las 3 -> primeras 2 reciben +1, tercera 0.
    const res = calcularVenta(
      [
        { quantity: 1, unitPrice: 10, discountPercentage: 0 },
        { quantity: 1, unitPrice: 10, discountPercentage: 0 },
        { quantity: 1, unitPrice: 10, discountPercentage: 0 },
      ],
      5
    )

    expect(res.descuentoGlobalTotal).toBe(2)
    expect(res.lineas.map((l) => l.descuentoGlobalAsignado)).toEqual([1, 1, 0])
    expect(res.baseFinalTotal).toBe(28)
    expect(res.lineas.reduce((s, l) => s + l.iva, 0)).toBe(res.ivaTotal)
    expect(res.baseFinalTotal + res.ivaTotal).toBe(res.total)
  })

  it('maneja valores grandes ($ 999.999.999) sin desbordar enteros en el reparto proporcional', () => {
    const res = calcularVenta(
      [
        { quantity: 1, unitPrice: 999_999_999, discountPercentage: 0 },
        { quantity: 1, unitPrice: 333_333_333, discountPercentage: 0 },
      ],
      7
    )
    expect(Number.isSafeInteger(res.total)).toBe(true)
    expect(res.lineas.reduce((s, l) => s + l.descuentoGlobalAsignado, 0)).toBe(
      res.descuentoGlobalTotal
    )
  })

  it('rechaza cantidades <= 0, no enteras, o porcentajes fuera de 0..100', () => {
    expect(() => calcularVenta([], 0)).toThrow()
    expect(() => calcularVenta([{ quantity: 0, unitPrice: 1000 }], 0)).toThrow()
    expect(() => calcularVenta([{ quantity: 1.5, unitPrice: 1000 }], 0)).toThrow()
    expect(() => calcularVenta([{ quantity: 1, unitPrice: 1000, discountPercentage: 105 }], 0)).toThrow()
    expect(() => calcularVenta([{ quantity: 1, unitPrice: 1000 }], -1)).toThrow()
  })
})

describe('Dominio · Reglas de crédito, pagos y estados (Sección 4.3)', () => {
  it('el método CREDIT nunca suma a lo pagado (F11)', () => {
    expect(
      calcularPagadoReal([
        { method: 'CASH', amount: 20_000 },
        { method: 'CREDIT', amount: 19_794 },
      ])
    ).toBe(20_000)

    expect(calcularPagadoReal([{ method: 'CREDIT', amount: 50_000 }])).toBe(0)
  })

  it('pago mixto cust_01, 1 ud: 20.000 efectivo + crédito → pagado 20.000, saldo 19.794, estado ABONADA', () => {
    const inv = makeInvoice({
      total: 39_794,
      dueDate: '2027-01-15T15:00:00.000Z',
      payments: [
        {
          id: 'pay_1',
          date: '2026-12-17T15:00:00.000Z',
          amount: 20_000,
          method: 'CASH',
          recordedByUserId: 'usr_seller_01',
          recordedByUserName: 'Vendedor de la demo',
        },
        {
          id: 'pay_2',
          date: '2026-12-17T15:00:00.000Z',
          amount: 19_794,
          method: 'CREDIT',
          recordedByUserId: 'usr_seller_01',
          recordedByUserName: 'Vendedor de la demo',
        },
      ],
    })

    const evalRes = evaluarEstadoFactura(inv, '2026-12-17')
    expect(evalRes.paidAmount).toBe(20_000)
    expect(evalRes.balance).toBe(19_794)
    expect(evalRes.status).toBe('PARTIAL')
    expect(INVOICE_STATUS_LABELS[evalRes.status]).toBe('Abonada')
    expect(evalRes.isOverdue).toBe(false)

    const debt = calcularDeudaCliente('cust_01', [{ ...inv, ...evalRes }])
    expect(debt).toBe(19_794)
  })

  it('deriva estados PAGADA, VENCIDA, ABONADA, PENDIENTE y ANULADA según fecha de hoy', () => {
    const base = makeInvoice({ total: 100_000, dueDate: '2026-12-10T15:00:00.000Z' })

    expect(evaluarEstadoFactura({ ...base, status: 'CANCELLED' }, '2026-12-17').status).toBe('CANCELLED')

    expect(
      evaluarEstadoFactura(
        {
          ...base,
          payments: [
            {
              id: 'p1',
              date: '2026-12-01T15:00:00.000Z',
              amount: 100_000,
              method: 'TRANSFER',
              recordedByUserId: 'u',
              recordedByUserName: 'U',
            },
          ],
        },
        '2026-12-17'
      ).status
    ).toBe('PAID')

    const overdue = evaluarEstadoFactura(base, '2026-12-17')
    expect(overdue.status).toBe('OVERDUE')
    expect(overdue.isOverdue).toBe(true)
    expect(overdue.daysOverdue).toBe(7)

    const pendingToday = evaluarEstadoFactura(base, '2026-12-10')
    expect(pendingToday.status).toBe('PENDING')
    expect(pendingToday.isOverdue).toBe(false)
    expect(pendingToday.daysOverdue).toBe(0)
  })

  it('rechaza crédito al mostrador, cupo excedido, abonos inválidos y anulación con abonos', () => {
    const walkIn = makeCustomer({ id: WALK_IN_CUSTOMER_ID, name: 'Cliente de mostrador', creditLimit: 0 })
    expect(() => validarVentaCredito({ customer: walkIn, deudaActual: 0, saldoNuevo: 10_000 })).toThrow()

    const cust = makeCustomer({ creditLimit: 100_000 })
    expect(() => validarVentaCredito({ customer: cust, deudaActual: 70_000, saldoNuevo: 31_000 })).toThrow()
    expect(() => validarVentaCredito({ customer: cust, deudaActual: 70_000, saldoNuevo: 30_000 })).not.toThrow()

    const openInv = makeInvoice({ total: 50_000, paidAmount: 0, balance: 50_000, status: 'PENDING' })
    expect(() => validarAbono({ invoice: openInv, amount: 0, method: 'CASH' })).toThrow()
    expect(() => validarAbono({ invoice: openInv, amount: 50_001, method: 'CASH' })).toThrow()
    expect(() => validarAbono({ invoice: openInv, amount: 10_000, method: 'CREDIT' })).toThrow()
    expect(() => validarAbono({ invoice: openInv, amount: 50_000, method: 'TRANSFER' })).not.toThrow()

    const paidPartialInv = makeInvoice({
      total: 50_000,
      paidAmount: 10_000,
      balance: 40_000,
      status: 'PARTIAL',
      payments: [
        {
          id: 'p1',
          date: '2026-12-10T15:00:00.000Z',
          amount: 10_000,
          method: 'CASH',
          recordedByUserId: 'u',
          recordedByUserName: 'U',
        },
      ],
    })
    expect(() => validarAnulacion({ invoice: paidPartialInv })).toThrow(/abonos/i)
    expect(() => validarAnulacion({ invoice: openInv })).not.toThrow()
  })
})

describe('Dominio · verificarInvariantes (Sección 4.4)', () => {
  function makeValidState(): DemoState {
    const prod = makeProduct({ id: 'prod_01', currentStock: 9 })
    const cust = makeCustomer({ id: 'cust_01', usedCredit: 39_794 })
    const inv = makeInvoice({ id: 'inv_0001', number: 'FAC-0001', balance: 39_794, paidAmount: 0 })
    const movInit: StockMovement = {
      id: 'mov_1',
      businessId: DEMO_BUSINESS_ID,
      productId: 'prod_01',
      type: 'INITIAL',
      quantity: 10,
      unitCost: 28_500,
      balanceBefore: 0,
      balanceAfter: 10,
      referenceNumber: 'INV-INICIAL',
      reason: 'Saldo inicial',
      userId: 'usr_admin_01',
      userName: 'Admin de la demo',
      createdAt: '2026-06-01T15:00:00.000Z',
      updatedAt: '2026-06-01T15:00:00.000Z',
    }
    const movSale: StockMovement = {
      id: 'mov_2',
      businessId: DEMO_BUSINESS_ID,
      productId: 'prod_01',
      type: 'SALE',
      quantity: -1,
      unitCost: 28_500,
      balanceBefore: 10,
      balanceAfter: 9,
      referenceId: 'inv_0001',
      referenceNumber: 'FAC-0001',
      reason: 'Venta FAC-0001',
      userId: 'usr_seller_01',
      userName: 'Vendedor de la demo',
      createdAt: '2026-12-01T15:00:00.000Z',
      updatedAt: '2026-12-01T15:00:00.000Z',
    }
    return {
      version: 1,
      ancla: '2026-12-17',
      modificado: false,
      productos: [prod],
      clientes: [cust],
      facturas: [inv],
      movimientos: [movInit, movSale],
    }
  }

  it('aprueba un estado válido y coincide el total de cartera', () => {
    const state = makeValidState()
    expect(() => verificarInvariantes(state, '2026-12-17')).not.toThrow()
    expect(calcularTotalCartera(state.facturas)).toBe(39_794)
  })

  it('detecta ruptura en cada una de las 6 verdades', () => {
    // Verdad 1: stock != suma de movimientos
    const s1 = makeValidState()
    s1.productos[0]!.currentStock = 50
    expect(() => verificarInvariantes(s1, '2026-12-17')).toThrow()

    // Verdad 2: deuda cliente != suma de saldos
    const s2 = makeValidState()
    s2.clientes[0]!.usedCredit = 0
    expect(() => verificarInvariantes(s2, '2026-12-17')).toThrow()

    // Verdad 3: total != pagado + saldo
    const s3 = makeValidState()
    s3.facturas[0]!.balance = 10_000
    expect(() => verificarInvariantes(s3, '2026-12-17')).toThrow()

    // Verdad 5: venta sin movimiento de inventario
    const s5 = makeValidState()
    s5.movimientos = s5.movimientos.filter((m) => m.type !== 'SALE')
    s5.productos[0]!.currentStock = 10
    expect(() => verificarInvariantes(s5, '2026-12-17')).toThrow()

    // Verdad 6: identificador roto en sustituto o cliente
    const s6 = makeValidState()
    s6.productos[0]!.substituteIds = ['prod_fantasma']
    expect(() => verificarInvariantes(s6, '2026-12-17')).toThrow()
  })
})

describe('Dominio · Diferenciadores de bodega (compatibilidad, sustitutos y mensaje de cobro)', () => {
  it('identifica repuestos compatibles por marca, modelo o motor de la flota', () => {
    const vehicle = { brand: 'Chevrolet', model: 'D-Max 3.0 Diesel', engine: '4JJ1' }
    expect(
      productoEsCompatibleConVehiculo(
        { compatibleModels: ['Chevrolet D-Max 2.5/3.0', 'Isuzu NPR'] },
        vehicle
      )
    ).toBe(true)
    expect(
      productoEsCompatibleConVehiculo({ compatibleModels: ['Toyota Hilux 2.8'] }, vehicle)
    ).toBe(false)
    expect(
      productoEsCompatibleConVehiculo({ compatibleModels: ['Motor 4JJ1 Euro IV'] }, vehicle)
    ).toBe(true)
  })

  it('devuelve solo sustitutos con stock positivo ordenados por mayor disponibilidad', () => {
    const outProd = makeProduct({ id: 'p_out', currentStock: 0, substituteIds: ['p_zero', 'p_low', 'p_high'] })
    const pZero = makeProduct({ id: 'p_zero', sku: 'SUB-0', currentStock: 0 })
    const pLow = makeProduct({ id: 'p_low', sku: 'SUB-5', currentStock: 5 })
    const pHigh = makeProduct({ id: 'p_high', sku: 'SUB-22', currentStock: 22 })

    const subs = obtenerSustitutosDisponibles(outProd, [outProd, pZero, pLow, pHigh])
    expect(subs.map((s) => s.sku)).toEqual(['SUB-22', 'SUB-5'])
  })

  it('genera mensaje de cobro claro para factura vencida y para factura próxima a vencer', () => {
    const overdueMsg = generarMensajeCobro({
      companyName: 'Repuestos La Muestra',
      customerName: 'Taller La Rampa',
      invoiceNumber: 'FAC-0068',
      balanceFormatted: '$ 880.523',
      dueDateFormatted: '10/11/2026',
      daysRemaining: -37,
    })
    expect(overdueMsg).toContain('Taller La Rampa')
    expect(overdueMsg).toContain('FAC-0068')
    expect(overdueMsg).toContain('37 días')
    expect(overdueMsg).toContain('$ 880.523')

    const dueSoonMsg = generarMensajeCobro({
      companyName: 'Repuestos La Muestra',
      customerName: 'Mecánica El Torno',
      invoiceNumber: 'FAC-0107',
      balanceFormatted: '$ 112.455',
      dueDateFormatted: '19/12/2026',
      daysRemaining: 2,
    })
    expect(dueSoonMsg).toContain('vence el 19/12/2026')
    expect(dueSoonMsg).not.toContain('vencida')
  })
})
