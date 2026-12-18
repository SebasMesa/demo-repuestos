import type { BaseEntity } from './common'

export type CustomerSegment =
  | 'WORKSHOP'     // Taller mecánico (precio taller / crédito)
  | 'CONTRACTOR'   // Contratista de obras / maquinaria
  | 'INDUSTRIAL'   // Empresa industrial / flotilla comercial
  | 'RETAIL'       // Cliente minorista / mostrador

export interface FleetVehicle {
  id: string
  licensePlate: string  // Placa (ej. "WLG-452")
  brand: string         // Marca (ej. "Chevrolet", "Caterpillar", "Toyota")
  model: string         // Modelo (ej. "D-Max", "Hilux 2.8", "Excavadora 320D")
  year: number
  engine?: string       // Motorización (ej. "2.8L Turbo Diesel")
  notes?: string
}

export interface CustomerNote {
  id: string
  createdAt: string
  userId: string
  userName: string
  text: string
}

export interface Customer extends BaseEntity {
  docNumber: string              // NIT o Cédula de Ciudadanía
  docType: 'NIT' | 'CC' | 'CE'
  name: string                   // Razón social o Nombre completo
  contactPerson?: string
  email: string
  phone: string
  city: string
  address: string
  segment: CustomerSegment
  discountPercentage: number     // Descuento habitual aplicado a compras (0 - 100)
  priceTier: 'PUBLIC' | 'WHOLESALE'
  
  // Parámetros de Crédito
  creditLimit: number            // Cupo de crédito en COP (ej. $ 15.000.000)
  usedCredit: number             // Saldo actual adeudado
  creditGraceDays: number        // Días de gracia para pago (ej. 30, 45, 60 días)
  
  // Flotilla de maquinaria asociada
  fleet: FleetVehicle[]
  
  // Notas internas
  internalNotes: CustomerNote[]
}

export interface CustomerFilters {
  query?: string
  segment?: CustomerSegment
  city?: string
  hasDebt?: boolean
}

export interface CreateCustomerInput {
  docNumber: string
  docType: 'NIT' | 'CC' | 'CE'
  name: string
  contactPerson?: string
  email: string
  phone: string
  city: string
  address: string
  segment: CustomerSegment
  discountPercentage?: number
  priceTier: 'PUBLIC' | 'WHOLESALE'
  creditLimit?: number
  creditGraceDays?: number
  fleet?: FleetVehicle[]
}

export type UpdateCustomerInput = Partial<CreateCustomerInput>
