import { create } from 'zustand'
import type { Product } from '@/data/schema/product'
import type { Customer } from '@/data/schema/customer'
import type { PaymentItem } from '@/data/schema/invoice'
import { calcularVenta } from '@/domain'

export interface CartItem {
  product: Product
  quantity: number
  unitPrice: number
  discountPct: number
}

export interface ParkedSale {
  id: string
  timestamp: string
  customer: Customer | null
  items: CartItem[]
  globalDiscountPct: number
  notes?: string
}

interface PosCartState {
  items: CartItem[]
  selectedCustomer: Customer | null
  selectedMachineryPlate: string | null
  globalDiscountPct: number
  payments: PaymentItem[]
  parkedSales: ParkedSale[]

  addItem: (product: Product, quantity?: number) => void
  updateQuantity: (productId: string, quantity: number) => void
  updateDiscount: (productId: string, discountPct: number) => void
  removeItem: (productId: string) => void
  clearCart: () => void
  resetAll: () => void

  setSelectedCustomer: (customer: Customer | null) => void
  setSelectedMachineryPlate: (plate: string | null) => void
  setGlobalDiscountPct: (pct: number) => void
  setPayments: (payments: PaymentItem[]) => void

  parkCurrentSale: (notes?: string) => boolean
  resumeParkedSale: (id: string) => void
  removeParkedSale: (id: string) => void

  // Selectores de cálculo (fuente única en src/domain/pricing.ts)
  getSubtotal: () => number
  getItemDiscountTotal: () => number
  getGlobalDiscountAmount: () => number
  getTotalDiscount: () => number
  getTaxAmount: () => number
  getTotal: () => number
  getTotalUnits: () => number
}

function calculateCartTotals(items: ReadonlyArray<CartItem>, globalDiscountPct: number) {
  if (items.length === 0) {
    return null
  }
  return calcularVenta(
    items.map((it) => ({
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      discountPercentage: it.discountPct,
    })),
    globalDiscountPct
  )
}

export const usePosCartStore = create<PosCartState>((set, get) => ({
  items: [],
  selectedCustomer: null,
  selectedMachineryPlate: null,
  globalDiscountPct: 0,
  payments: [],
  parkedSales: [],

  addItem: (product: Product, quantity = 1) => {
    if (!Number.isInteger(quantity) || quantity <= 0) return
    const { items, selectedCustomer } = get()
    const existingIndex = items.findIndex((it) => it.product.id === product.id)

    const defaultPrice =
      selectedCustomer?.priceTier === 'WHOLESALE'
        ? product.wholesalePrice
        : product.publicPrice

    if (existingIndex > -1) {
      const updated = [...items]
      const current = updated[existingIndex]!
      const newQty = current.quantity + quantity
      if (newQty <= product.currentStock) {
        updated[existingIndex] = { ...current, quantity: newQty }
        set({ items: updated })
      }
    } else if (quantity <= product.currentStock) {
      set({
        items: [
          ...items,
          {
            product,
            quantity,
            unitPrice: defaultPrice,
            discountPct: selectedCustomer?.discountPercentage ?? 0,
          },
        ],
      })
    }
  },

  updateQuantity: (productId: string, quantity: number) => {
    const { items } = get()
    if (!Number.isFinite(quantity) || quantity <= 0) {
      get().removeItem(productId)
      return
    }

    const intQty = Math.floor(quantity)
    if (intQty <= 0) {
      get().removeItem(productId)
      return
    }

    const updated = items.map((it) => {
      if (it.product.id === productId) {
        const cappedQty = Math.min(intQty, it.product.currentStock)
        return { ...it, quantity: cappedQty }
      }
      return it
    })
    set({ items: updated })
  },

  updateDiscount: (productId: string, discountPct: number) => {
    const safePct = Number.isFinite(discountPct) ? discountPct : 0
    const { items } = get()
    const updated = items.map((it) => {
      if (it.product.id === productId) {
        return { ...it, discountPct: Math.max(0, Math.min(100, safePct)) }
      }
      return it
    })
    set({ items: updated })
  },

  removeItem: (productId: string) => {
    set({ items: get().items.filter((it) => it.product.id !== productId) })
  },

  clearCart: () => {
    set({
      items: [],
      selectedCustomer: null,
      selectedMachineryPlate: null,
      globalDiscountPct: 0,
      payments: [],
    })
  },

  resetAll: () => {
    set({
      items: [],
      selectedCustomer: null,
      selectedMachineryPlate: null,
      globalDiscountPct: 0,
      payments: [],
      parkedSales: [],
    })
  },

  setSelectedCustomer: (customer: Customer | null) => {
    const { items } = get()
    const updatedItems = items.map((it) => {
      const price =
        customer?.priceTier === 'WHOLESALE'
          ? it.product.wholesalePrice
          : it.product.publicPrice
      return {
        ...it,
        unitPrice: price,
        discountPct: customer ? customer.discountPercentage : 0,
      }
    })

    set({
      selectedCustomer: customer,
      selectedMachineryPlate: null,
      items: updatedItems,
    })
  },

  setSelectedMachineryPlate: (plate: string | null) => {
    set({ selectedMachineryPlate: plate })
  },

  setGlobalDiscountPct: (pct: number) => {
    const safePct = Number.isFinite(pct) ? pct : 0
    set({ globalDiscountPct: Math.max(0, Math.min(100, safePct)) })
  },

  setPayments: (payments: PaymentItem[]) => {
    set({ payments })
  },

  parkCurrentSale: (notes?: string) => {
    const { items, selectedCustomer, globalDiscountPct, parkedSales } = get()
    if (items.length === 0) return false

    const newParked: ParkedSale = {
      id: `PARK-${parkedSales.length + 1}`,
      timestamp: new Date().toISOString(),
      customer: selectedCustomer,
      items: [...items],
      globalDiscountPct,
      notes,
    }

    set({
      parkedSales: [newParked, ...parkedSales],
      items: [],
      selectedCustomer: null,
      selectedMachineryPlate: null,
      globalDiscountPct: 0,
      payments: [],
    })
    return true
  },

  resumeParkedSale: (id: string) => {
    const { parkedSales } = get()
    const target = parkedSales.find((p) => p.id === id)
    if (!target) return

    set({
      items: target.items,
      selectedCustomer: target.customer,
      selectedMachineryPlate: null,
      globalDiscountPct: target.globalDiscountPct,
      parkedSales: parkedSales.filter((p) => p.id !== id),
    })
  },

  removeParkedSale: (id: string) => {
    set({
      parkedSales: get().parkedSales.filter((p) => p.id !== id),
    })
  },

  getSubtotal: () => {
    const calc = calculateCartTotals(get().items, get().globalDiscountPct)
    return calc ? calc.brutoTotal : 0
  },

  getItemDiscountTotal: () => {
    const calc = calculateCartTotals(get().items, get().globalDiscountPct)
    return calc ? calc.descuentoLineaTotal : 0
  },

  getGlobalDiscountAmount: () => {
    const calc = calculateCartTotals(get().items, get().globalDiscountPct)
    return calc ? calc.descuentoGlobalTotal : 0
  },

  getTotalDiscount: () => {
    const calc = calculateCartTotals(get().items, get().globalDiscountPct)
    return calc ? calc.descuentoTotal : 0
  },

  getTaxAmount: () => {
    const calc = calculateCartTotals(get().items, get().globalDiscountPct)
    return calc ? calc.ivaTotal : 0
  },

  getTotal: () => {
    const calc = calculateCartTotals(get().items, get().globalDiscountPct)
    return calc ? calc.total : 0
  },

  getTotalUnits: () => {
    return get().items.reduce((sum, item) => sum + item.quantity, 0)
  },
}))
