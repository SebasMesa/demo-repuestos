import type { BaseEntity } from './common'

export type StockHealthStatus = 'HEALTHY' | 'LOW' | 'OUT_OF_STOCK' | 'OVERSTOCK'

export type TechnicalCategory =
  | 'FILTERS'         // Filtros de aceite, aire, combustible
  | 'IGNITION'        // Bujías, bobinas, cables
  | 'BRAKES'          // Pastillas, discos, líquidos
  | 'SUSPENSION'      // Amortiguadores, terminales, rodamientos
  | 'ENGINE_BELTS'    // Correas de repartición, poleas
  | 'BATTERIES'       // Baterías automotrices e industriales
  | 'LUBRICANTS'      // Aceites y fluidos de transmisión
  | 'POWER_TOOLS'     // Herramientas eléctricas (Tarken, Norvel, Rotamak)
  | 'HAND_TOOLS'      // Herramientas manuales y dados
  | 'HEAVY_MACHINERY' // Repuestos para maquinaria pesada / agrícola

export interface PhysicalLocation {
  rack: string    // Estante/Rack (ej. "R-04")
  shelf: string   // Fila/Repisa (ej. "F-02")
  level: string   // Nivel (ej. "N-03")
  bin: string     // Gaveta/Cajón (ej. "G-12")
}

export interface SerialNumberRecord {
  serialNumber: string
  status: 'IN_STOCK' | 'SOLD' | 'UNDER_WARRANTY' | 'EXPIRED_WARRANTY'
  warrantyExpiryDate?: string // ISO date string
  invoiceNumber?: string
}

export interface KitItem {
  productId: string
  quantity: number
  productName?: string
  unitPrice?: number
}

export interface Product extends BaseEntity {
  sku: string                     // Código interno (ej. "FIL-NOR-001")
  oemCode: string                 // Código de referencia (ej. "OEM-0001")
  technicalName: string           // Nombre técnico descriptivo
  brand: string                   // Norvel, Kaiden, Ignia, Frenara, etc.
  category: TechnicalCategory
  subCategory?: string
  compatibleModels: string[]      // Modelos de vehículos o máquinas compatibles
  location: PhysicalLocation
  
  // Costos y Precios (en COP)
  averageCost: number             // Costo promedio ponderado
  lastPurchaseCost: number        // Último costo de compra facturado
  publicPrice: number             // Precio venta al público
  wholesalePrice: number          // Precio mayorista / talleres

  // Existencias
  currentStock: number            // Stock actual en bodega
  minStock: number                // Stock mínimo preventivo
  maxStock: number                // Stock máximo deseado
  healthStatus: StockHealthStatus // Calculado según stocks

  // Multimedia
  images: string[]

  // Relaciones
  substituteIds: string[]         // IDs de repuestos sustitutos o compatibles
  isKit: boolean                  // Si es combo / kit
  kitItems?: KitItem[]            // Componentes del kit si aplica
  
  // Herramientas de alto valor
  isSerialized: boolean           // Si maneja números de serie
  serialNumbers?: SerialNumberRecord[]
}

export interface ProductFilters {
  query?: string
  brand?: string
  category?: TechnicalCategory
  status?: StockHealthStatus
  locationRack?: string
  minPrice?: number
  maxPrice?: number
}

export interface CreateProductInput {
  sku: string
  oemCode: string
  technicalName: string
  brand: string
  category: TechnicalCategory
  subCategory?: string
  compatibleModels: string[]
  location: PhysicalLocation
  averageCost: number
  lastPurchaseCost: number
  publicPrice: number
  wholesalePrice: number
  currentStock: number
  minStock: number
  maxStock: number
  images?: string[]
  substituteIds?: string[]
  isKit?: boolean
  kitItems?: KitItem[]
  isSerialized?: boolean
}

export type UpdateProductInput = Partial<CreateProductInput>

export interface StockAdjustmentInput {
  quantityChange: number // positivo o negativo
  reason: 'AUDIT_SURPLUS' | 'SCRAP_DAMAGE' | 'WARRANTY_RETURN' | 'PHYSICAL_INVENTORY'
  justification: string // Obligatorio, validado con Zod
  userId: string
  userName: string
}
