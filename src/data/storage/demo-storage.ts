import { z } from 'zod'
import {
  calcularDeudaCliente,
  diffCalendarDays,
  evaluarEstadoFactura,
  toLocalYmd,
  verificarInvariantes,
  type DemoState,
} from '@/domain'
import { generateDemoState } from '@/data/seed/generate-demo-state'
import { DEFAULT_DEMO_DELAY_MS } from '@/data/repositories/mock/delay'

/** Clave única versionada en localStorage (sección 6). */
export const DEMO_STORAGE_KEY = 'demo-repuestos:v1'

const PhysicalLocationSchema = z.object({
  rack: z.string(),
  shelf: z.string(),
  level: z.string(),
  bin: z.string(),
})

const SerialNumberRecordSchema = z.object({
  serialNumber: z.string(),
  status: z.enum(['IN_STOCK', 'SOLD', 'UNDER_WARRANTY', 'EXPIRED_WARRANTY']),
  warrantyExpiryDate: z.string().optional(),
  invoiceNumber: z.string().optional(),
})

const KitItemSchema = z.object({
  productId: z.string(),
  quantity: z.number().int().positive(),
  productName: z.string().optional(),
  unitPrice: z.number().optional(),
})

const ProductSchema = z.object({
  id: z.string().min(1),
  businessId: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  sku: z.string().min(1),
  oemCode: z.string(),
  technicalName: z.string().min(1),
  brand: z.string().min(1),
  category: z.enum([
    'FILTERS',
    'IGNITION',
    'BRAKES',
    'SUSPENSION',
    'ENGINE_BELTS',
    'BATTERIES',
    'LUBRICANTS',
    'POWER_TOOLS',
    'HAND_TOOLS',
    'HEAVY_MACHINERY',
  ]),
  subCategory: z.string().optional(),
  compatibleModels: z.array(z.string()),
  location: PhysicalLocationSchema,
  averageCost: z.number().min(0),
  lastPurchaseCost: z.number().min(0),
  publicPrice: z.number().min(0),
  wholesalePrice: z.number().min(0),
  currentStock: z.number().int().min(0),
  minStock: z.number().int().min(0),
  maxStock: z.number().int().min(0),
  healthStatus: z.enum(['HEALTHY', 'LOW', 'OUT_OF_STOCK', 'OVERSTOCK']),
  images: z.array(z.string()),
  substituteIds: z.array(z.string()),
  isKit: z.boolean(),
  kitItems: z.array(KitItemSchema).optional(),
  isSerialized: z.boolean(),
  serialNumbers: z.array(SerialNumberRecordSchema).optional(),
})

const FleetVehicleSchema = z.object({
  id: z.string().min(1),
  licensePlate: z.string(),
  brand: z.string(),
  model: z.string(),
  year: z.number().int(),
  engine: z.string().optional(),
  notes: z.string().optional(),
})

const CustomerNoteSchema = z.object({
  id: z.string().min(1),
  createdAt: z.string(),
  userId: z.string(),
  userName: z.string(),
  text: z.string(),
})

const CustomerSchema = z.object({
  id: z.string().min(1),
  businessId: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  docNumber: z.string(),
  docType: z.enum(['NIT', 'CC', 'CE']),
  name: z.string().min(1),
  contactPerson: z.string().optional(),
  email: z.string(),
  phone: z.string(),
  city: z.string(),
  address: z.string(),
  segment: z.enum(['WORKSHOP', 'CONTRACTOR', 'INDUSTRIAL', 'RETAIL']),
  discountPercentage: z.number().min(0).max(100),
  priceTier: z.enum(['PUBLIC', 'WHOLESALE']),
  creditLimit: z.number().min(0),
  usedCredit: z.number().min(0),
  creditGraceDays: z.number().int().min(0),
  fleet: z.array(FleetVehicleSchema),
  internalNotes: z.array(CustomerNoteSchema),
})

const InvoiceLineItemSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  sku: z.string(),
  name: z.string(),
  quantity: z.number().int().positive(),
  unitPrice: z.number().min(0),
  unitCost: z.number().min(0),
  discountPercentage: z.number().min(0).max(100),
  discountAmount: z.number().min(0),
  taxRate: z.number().min(0),
  taxAmount: z.number().min(0),
  subtotal: z.number().min(0),
  total: z.number().min(0),
})

const PaymentRecordSchema = z.object({
  id: z.string().min(1),
  date: z.string(),
  amount: z.number().positive(),
  method: z.enum(['CASH', 'TRANSFER', 'CARD', 'CREDIT']),
  reference: z.string().optional(),
  notes: z.string().optional(),
  recordedByUserId: z.string(),
  recordedByUserName: z.string(),
})

const InvoiceSchema = z.object({
  id: z.string().min(1),
  businessId: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  number: z.string().min(1),
  customerId: z.string().min(1),
  customerName: z.string(),
  customerDocNumber: z.string(),
  sellerId: z.string(),
  sellerName: z.string(),
  issueDate: z.string(),
  dueDate: z.string(),
  items: z.array(InvoiceLineItemSchema).min(1),
  subtotal: z.number().min(0),
  totalDiscount: z.number().min(0),
  globalDiscountPct: z.number().min(0).max(100).optional(),
  taxRate: z.number().min(0),
  taxAmount: z.number().min(0),
  withholdingTaxRate: z.number().optional(),
  withholdingTaxAmount: z.number().optional(),
  total: z.number().int().min(0),
  payments: z.array(PaymentRecordSchema),
  paidAmount: z.number().int().min(0),
  balance: z.number().int().min(0),
  status: z.enum(['PAID', 'PARTIAL', 'PENDING', 'OVERDUE', 'CANCELLED']),
  isOverdue: z.boolean(),
  daysOverdue: z.number().int().min(0),
  notes: z.string().optional(),
  cancelledAt: z.string().optional(),
  cancelReason: z.string().optional(),
})

const StockMovementSchema = z.object({
  id: z.string().min(1),
  businessId: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  productId: z.string().min(1),
  type: z.enum([
    'INITIAL',
    'PURCHASE',
    'SALE',
    'ADJUSTMENT_IN',
    'ADJUSTMENT_OUT',
    'RETURN',
    'WARRANTY',
  ]),
  quantity: z.number().int(),
  unitCost: z.number().min(0),
  balanceBefore: z.number().int(),
  balanceAfter: z.number().int(),
  referenceId: z.string().optional(),
  referenceNumber: z.string().optional(),
  reason: z.string(),
  userId: z.string(),
  userName: z.string(),
})

export const DemoStateSchema = z.object({
  version: z.literal(1),
  ancla: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  modificado: z.boolean(),
  productos: z.array(ProductSchema),
  clientes: z.array(CustomerSchema),
  facturas: z.array(InvoiceSchema),
  movimientos: z.array(StockMovementSchema),
})

function cloneData<T>(value: T): T {
  return structuredClone(value)
}

function syncDerivedState(state: DemoState, hoyYmd: string): DemoState {
  const facturas = state.facturas.map((inv) => {
    const evalRes = evaluarEstadoFactura(inv, hoyYmd)
    return {
      ...inv,
      ...evalRes,
    }
  })

  const clientes = state.clientes.map((c) => ({
    ...c,
    usedCredit: calcularDeudaCliente(c.id, facturas),
  }))

  return {
    ...state,
    facturas,
    clientes,
  }
}

export interface DemoStoreOptions {
  storage?: Storage | null
  getTodayYmd?: () => string
  delayMs?: number
  verifyInvariants?: boolean
}

/**
 * Almacén único versionado del estado completo de la demo (`demo-repuestos:v1`).
 * Maneja validación Zod, expiración por fecha, clones inmutables e invariantes en desarrollo.
 */
export class DemoStateStore {
  private readonly explicitStorage?: Storage | null
  private readonly getTodayYmd: () => string
  readonly delayMs: number
  private readonly shouldVerify: boolean

  private state: DemoState | null = null
  private notice: string | null = null
  private storageUnavailable = false

  constructor(options: DemoStoreOptions = {}) {
    this.explicitStorage = options.storage
    this.getTodayYmd = options.getTodayYmd ?? (() => toLocalYmd())
    this.delayMs = options.delayMs ?? DEFAULT_DEMO_DELAY_MS
    this.shouldVerify = options.verifyInvariants ?? Boolean(import.meta.env.DEV || import.meta.env.MODE === 'test')
  }

  private getStorage(): Storage | null {
    if (this.storageUnavailable) return null
    if (this.explicitStorage !== undefined) {
      if (this.explicitStorage === null) {
        this.storageUnavailable = true
        this.notice =
          'El guardado local no está disponible. La demo funciona solo en memoria en esta pestaña.'
      }
      return this.explicitStorage
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage
      }
    } catch {
      this.storageUnavailable = true
      this.notice =
        'Tu navegador bloqueó el guardado local. La demo funciona en memoria en esta pestaña.'
    }
    return null
  }

  private persist(state: DemoState): void {
    const storage = this.getStorage()
    if (!storage) return
    try {
      storage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state))
    } catch {
      this.storageUnavailable = true
      this.notice =
        'No se pudo guardar en tu navegador. Los cambios siguen activos en memoria en esta pestaña.'
    }
  }

  private loadOrInit(): DemoState {
    const hoy = this.getTodayYmd()
    const storage = this.getStorage()

    if (!storage) {
      const fresh = generateDemoState(hoy)
      this.state = fresh
      return fresh
    }

    let raw: string | null = null
    try {
      raw = storage.getItem(DEMO_STORAGE_KEY)
    } catch {
      this.storageUnavailable = true
      this.notice =
        'Tu navegador bloqueó el guardado local. La demo funciona en memoria en esta pestaña.'
      const fresh = generateDemoState(hoy)
      this.state = fresh
      return fresh
    }

    if (!raw) {
      const fresh = generateDemoState(hoy)
      this.state = fresh
      this.persist(fresh)
      return fresh
    }

    try {
      const parsedJson: unknown = JSON.parse(raw)
      const parsedResult = DemoStateSchema.safeParse(parsedJson)
      if (!parsedResult.success) {
        throw new Error('Esquema inválido en localStorage')
      }

      const loaded = parsedResult.data
      verificarInvariantes(loaded, loaded.ancla)

      const sinCambiosYCambioDia = !loaded.modificado && loaded.ancla !== hoy
      const expiroTras7Dias =
        loaded.modificado && diffCalendarDays(loaded.ancla, hoy) >= 7

      if (sinCambiosYCambioDia || expiroTras7Dias) {
        const fresh = generateDemoState(hoy)
        this.state = fresh
        this.persist(fresh)
        return fresh
      }

      const synced = syncDerivedState(loaded, hoy)
      this.state = synced
      return synced
    } catch {
      this.notice =
        'Los datos guardados estaban dañados y la demo se reinició con datos nuevos.'
      const fresh = generateDemoState(hoy)
      this.state = fresh
      this.persist(fresh)
      return fresh
    }
  }

  private ensureState(): DemoState {
    if (!this.state) {
      return this.loadOrInit()
    }
    const hoy = this.getTodayYmd()
    const synced = syncDerivedState(this.state, hoy)
    this.state = synced
    return synced
  }

  /** Devuelve una copia clonada del estado actual con mora y deuda al día de hoy. */
  getSnapshot(): DemoState {
    return cloneData(this.ensureState())
  }

  /** Aplica una mutación transaccional en memoria, valida invariantes y persiste. */
  mutate<T>(updater: (draft: DemoState, hoyYmd: string) => T): T {
    const hoy = this.getTodayYmd()
    const current = this.ensureState()
    const draft = cloneData(current)

    const result = updater(draft, hoy)
    const synced = syncDerivedState(draft, hoy)
    synced.modificado = true

    if (this.shouldVerify) {
      verificarInvariantes(synced, hoy)
    }

    this.state = synced
    this.persist(synced)
    return cloneData(result)
  }

  /** Reinicia la demo al estado inicial limpio con fecha de hoy. */
  reset(fechaAncla?: string): DemoState {
    const hoy = fechaAncla ?? this.getTodayYmd()
    const fresh = generateDemoState(hoy)
    this.state = fresh
    this.notice = null
    this.persist(fresh)
    return cloneData(fresh)
  }

  getToday(): string {
    return this.getTodayYmd()
  }

  getNotice(): string | null {
    this.ensureState()
    return this.notice
  }

  clearNotice(): void {
    this.notice = null
  }
}

export const demoStore = new DemoStateStore()
