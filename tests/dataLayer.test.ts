import { describe, it, expect } from 'vitest'
import { productRepository, invoiceRepository, customerRepository, demoStore } from '@/data/repositories'
import { formatCOP, parseCOP } from '@/shared/lib/currency'
import { formatDate } from '@/shared/lib/dates'

describe('Capa de Datos y Dominio (Fase 1)', () => {
  it('debe contener al menos 60 productos técnicos de repuestos', async () => {
    const products = await productRepository.getAll()
    expect(products.length).toBeGreaterThanOrEqual(60)
  })

  it('debe tener consistencia matemática estricta en el Kardex de cada producto', () => {
    const snapshot = demoStore.getSnapshot()
    snapshot.productos.forEach((prod) => {
      const prodMovements = snapshot.movimientos
        .filter((m) => m.productId === prod.id)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())

      if (prodMovements.length > 0) {
        const lastMovement = prodMovements[prodMovements.length - 1]!
        expect(lastMovement.balanceAfter).toBe(prod.currentStock)
      }
    })
  })

  it('debe formatear moneda en pesos colombianos (COP) sin decimales con punto de miles', () => {
    expect(formatCOP(1250000)).toBe('$ 1.250.000')
    expect(formatCOP(0)).toBe('$ 0')
    expect(formatCOP(45000)).toBe('$ 45.000')
    expect(parseCOP('$ 1.250.000')).toBe(1250000)
  })

  it('debe formatear fechas en formato dd/mm/aaaa colombiano', () => {
    expect(formatDate('2024-05-15T10:00:00Z')).toBe('15/05/2024')
  })

  it('debe descontar inventario en el catálogo al crear una factura', async () => {
    const products = await productRepository.getAll()
    const targetProduct = products.find((p) => p.currentStock >= 5)!
    const initialStock = targetProduct.currentStock

    const customers = await customerRepository.getAll()
    const customer = customers[0]!

    const invoice = await invoiceRepository.create(
      {
        customerId: customer.id,
        items: [
          {
            productId: targetProduct.id,
            quantity: 2,
            unitPrice: targetProduct.publicPrice,
          },
        ],
        payments: [
          {
            method: 'CASH',
            amount: Math.round(targetProduct.publicPrice * 2 * 1.19),
          },
        ],
      },
      'usr_test_01',
      'Tester'
    )

    expect(invoice.number).toMatch(/^FAC-\d{4}$/)
    expect(invoice.items.length).toBe(1)

    // Validar que el stock disminuyó en 2
    const updatedProduct = await productRepository.getById(targetProduct.id)
    expect(updatedProduct?.currentStock).toBe(initialStock - 2)

    // Validar que se creó el movimiento Kardex
    const history = await productRepository.getMovementHistory(targetProduct.id)
    const latestMove = history[0]!
    expect(latestMove.type).toBe('SALE')
    expect(latestMove.quantity).toBe(-2)
    expect(latestMove.balanceAfter).toBe(initialStock - 2)
  })
})
