import type { ProductRepository } from '../product-repository'
import type {
  Product,
  ProductFilters,
  CreateProductInput,
  UpdateProductInput,
  StockAdjustmentInput,
} from '../../schema/product'
import type { StockMovement } from '../../schema/stock-movement'
import {
  calcularEstadoSaludStock,
  DEMO_BUSINESS_ID,
  ymdToMiddayIso,
} from '@/domain'
import type { DemoStateStore } from '@/data/storage/demo-storage'
import { simulateLatency } from './delay'

function nextProductId(products: ReadonlyArray<Product>): string {
  let max = 0
  for (const p of products) {
    const match = /^prod_(\d+)$/.exec(p.id)
    if (match) {
      max = Math.max(max, Number(match[1]))
    }
  }
  return `prod_${max + 1}`
}

function nextMovementId(movements: ReadonlyArray<StockMovement>, prefix: string): string {
  return `${prefix}_${movements.length + 1}`
}

export class MockProductRepository implements ProductRepository {
  private readonly store: DemoStateStore

  constructor(store: DemoStateStore) {
    this.store = store
  }

  async getAll(filters?: ProductFilters): Promise<Product[]> {
    await simulateLatency(this.store.delayMs)
    let result = this.store.getSnapshot().productos

    if (filters) {
      if (filters.query) {
        const q = filters.query.toLowerCase().trim()
        result = result.filter(
          (p) =>
            p.technicalName.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.oemCode.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q) ||
            p.compatibleModels.some((m) => m.toLowerCase().includes(q))
        )
      }

      if (filters.brand) {
        result = result.filter(
          (p) => p.brand.toLowerCase() === filters.brand?.toLowerCase()
        )
      }

      if (filters.category) {
        result = result.filter((p) => p.category === filters.category)
      }

      if (filters.status) {
        result = result.filter((p) => p.healthStatus === filters.status)
      }

      if (filters.locationRack) {
        result = result.filter(
          (p) => p.location.rack.toLowerCase() === filters.locationRack?.toLowerCase()
        )
      }

      if (filters.minPrice !== undefined) {
        result = result.filter((p) => p.publicPrice >= (filters.minPrice ?? 0))
      }

      if (filters.maxPrice !== undefined) {
        result = result.filter((p) => p.publicPrice <= (filters.maxPrice ?? Infinity))
      }
    }

    return result
  }

  async getById(id: string): Promise<Product | null> {
    await simulateLatency(this.store.delayMs)
    const product = this.store.getSnapshot().productos.find((p) => p.id === id)
    return product ?? null
  }

  async create(data: CreateProductInput): Promise<Product> {
    await simulateLatency(this.store.delayMs)

    return this.store.mutate((draft, hoyYmd) => {
      const now = ymdToMiddayIso(hoyYmd)
      const id = nextProductId(draft.productos)

      const duplicateSku = draft.productos.some(
        (p) => p.sku.toLowerCase() === data.sku.trim().toLowerCase()
      )
      if (duplicateSku) {
        throw new Error(`Ya existe un repuesto con el código ${data.sku}.`)
      }

      const newProduct: Product = {
        ...data,
        id,
        businessId: DEMO_BUSINESS_ID,
        images: data.images ?? [],
        substituteIds: data.substituteIds ?? [],
        isKit: Boolean(data.isKit),
        isSerialized: Boolean(data.isSerialized),
        healthStatus: calcularEstadoSaludStock(
          data.currentStock,
          data.minStock,
          data.maxStock
        ),
        createdAt: now,
        updatedAt: now,
      }

      draft.productos.unshift(newProduct)

      const initialMovement: StockMovement = {
        id: nextMovementId(draft.movimientos, 'mov_init'),
        businessId: DEMO_BUSINESS_ID,
        productId: id,
        type: 'INITIAL',
        quantity: data.currentStock,
        unitCost: data.averageCost,
        balanceBefore: 0,
        balanceAfter: data.currentStock,
        referenceNumber: 'ALTA-PROD',
        reason: 'Creación de repuesto en catálogo',
        userId: 'usr_admin_01',
        userName: 'Admin de la demo',
        createdAt: now,
        updatedAt: now,
      }
      draft.movimientos.unshift(initialMovement)

      return newProduct
    })
  }

  async update(id: string, data: UpdateProductInput): Promise<Product> {
    await simulateLatency(this.store.delayMs)

    return this.store.mutate((draft, hoyYmd) => {
      const index = draft.productos.findIndex((p) => p.id === id)
      if (index === -1) {
        throw new Error(`Producto con ID ${id} no encontrado`)
      }

      const current = draft.productos[index]!
      const now = ymdToMiddayIso(hoyYmd)
      const nextStock = data.currentStock ?? current.currentStock
      if (!Number.isInteger(nextStock) || nextStock < 0) {
        throw new Error('La existencia no puede ser negativa ni decimal.')
      }

      const updated: Product = {
        ...current,
        ...data,
        currentStock: nextStock,
        healthStatus: calcularEstadoSaludStock(
          nextStock,
          data.minStock ?? current.minStock,
          data.maxStock ?? current.maxStock
        ),
        updatedAt: now,
      }

      if (nextStock !== current.currentStock) {
        const delta = nextStock - current.currentStock
        draft.movimientos.unshift({
          id: nextMovementId(draft.movimientos, 'mov_upd'),
          businessId: DEMO_BUSINESS_ID,
          productId: id,
          type: delta > 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT',
          quantity: delta,
          unitCost: updated.averageCost,
          balanceBefore: current.currentStock,
          balanceAfter: nextStock,
          referenceNumber: `ACT-${String(draft.movimientos.length + 1).padStart(4, '0')}`,
          reason: 'Actualización de existencia desde ficha del repuesto',
          userId: 'usr_admin_01',
          userName: 'Admin de la demo',
          createdAt: now,
          updatedAt: now,
        })
      }

      draft.productos[index] = updated
      return updated
    })
  }

  async adjustStock(id: string, adjustment: StockAdjustmentInput): Promise<Product> {
    await simulateLatency(this.store.delayMs)

    return this.store.mutate((draft) => {
      const index = draft.productos.findIndex((p) => p.id === id)
      if (index === -1) {
        throw new Error(`Producto con ID ${id} no encontrado`)
      }

      if (!Number.isInteger(adjustment.quantityChange) || adjustment.quantityChange === 0) {
        throw new Error('La cantidad de ajuste debe ser un entero distinto de cero.')
      }

      const prod = draft.productos[index]!
      const prevStock = prod.currentStock
      const newStock = prevStock + adjustment.quantityChange

      if (newStock < 0) {
        throw new Error(
          `Solo quedan ${prevStock} unidades de "${prod.technicalName}". Baja la cantidad para seguir.`
        )
      }

      const now = new Date().toISOString()
      const seq = draft.movimientos.length + 1
      const movement: StockMovement = {
        id: nextMovementId(draft.movimientos, 'mov_adj'),
        businessId: DEMO_BUSINESS_ID,
        productId: id,
        type: adjustment.quantityChange >= 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT',
        quantity: adjustment.quantityChange,
        unitCost: prod.averageCost,
        balanceBefore: prevStock,
        balanceAfter: newStock,
        referenceNumber: `AJU-${String(seq).padStart(4, '0')}`,
        reason: adjustment.justification,
        userId: adjustment.userId,
        userName: adjustment.userName,
        createdAt: now,
        updatedAt: now,
      }
      draft.movimientos.unshift(movement)

      const updated: Product = {
        ...prod,
        currentStock: newStock,
        healthStatus: calcularEstadoSaludStock(newStock, prod.minStock, prod.maxStock),
        updatedAt: now,
      }
      draft.productos[index] = updated
      return updated
    })
  }

  async getMovementHistory(id: string): Promise<StockMovement[]> {
    await simulateLatency(this.store.delayMs)
    return this.store
      .getSnapshot()
      .movimientos.filter((m) => m.productId === id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }

  async getSubstitutes(id: string): Promise<Product[]> {
    await simulateLatency(this.store.delayMs)
    const snapshot = this.store.getSnapshot()
    const prod = snapshot.productos.find((p) => p.id === id)
    if (!prod || prod.substituteIds.length === 0) return []
    return snapshot.productos.filter((p) => prod.substituteIds.includes(p.id))
  }
}
