import type { FleetVehicle } from '@/data/schema/customer'
import type { Product } from '@/data/schema/product'

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

const GENERIC_VEHICLE_TOKENS = new Set([
  'diesel',
  'turbo',
  'gasolina',
  'tractocamion',
  'excavadora',
  'retroexcavadora',
  'camion',
  'camioneta',
  'sedan',
  'volqueta',
  'cargador',
  'bus',
  'van',
])

/**
 * Determina si un repuesto es compatible con un vehículo o máquina de la flota del cliente,
 * cruzando marca, código/modelo principal y motor contra `compatibleModels`.
 */
export function productoEsCompatibleConVehiculo(
  product: Pick<Product, 'compatibleModels'>,
  vehicle: Pick<FleetVehicle, 'brand' | 'model' | 'engine'>
): boolean {
  if (!product.compatibleModels || product.compatibleModels.length === 0) return false

  const brand = normalizeText(vehicle.brand)
  const modelTokens = normalizeText(vehicle.model)
    .split(/[\s/,-]+/)
    .filter((t) => t.length >= 2 && !GENERIC_VEHICLE_TOKENS.has(t))
  const engineTokens = vehicle.engine
    ? normalizeText(vehicle.engine)
        .split(/[\s/,-]+/)
        .filter((t) => t.length >= 3)
    : []

  return product.compatibleModels.some((rawEntry) => {
    const entry = normalizeText(rawEntry)
    if (!entry) return false

    const hasBrand = brand.length >= 3 && entry.includes(brand)
    const hasSpecificModel = modelTokens.some((tok) => entry.includes(tok))
    if (hasBrand && (hasSpecificModel || modelTokens.length === 0)) {
      return true
    }

    // Coincidencia directa por motor exacto (ej. Cummins ISX / 4JJ1)
    if (engineTokens.length > 0 && engineTokens.some((tok) => tok.length >= 4 && entry.includes(tok))) {
      return true
    }

    return false
  })
}

/**
 * Devuelve los repuestos equivalentes/sustitutos que sí tienen existencias en bodega,
 * ordenados de mayor a menor disponibilidad para ofrecerlos al instante en mostrador.
 */
export function obtenerSustitutosDisponibles(
  product: Pick<Product, 'id' | 'substituteIds'>,
  allProducts: ReadonlyArray<Product>
): Product[] {
  if (!product.substituteIds || product.substituteIds.length === 0) return []
  const byId = new Map(allProducts.map((p) => [p.id, p]))
  const result: Product[] = []

  for (const subId of product.substituteIds) {
    if (subId === product.id) continue
    const candidate = byId.get(subId)
    if (candidate && candidate.currentStock > 0) {
      result.push(candidate)
    }
  }

  return result.sort((a, b) => b.currentStock - a.currentStock)
}

export interface CollectionMessageParams {
  companyName: string
  customerName: string
  invoiceNumber: string
  balanceFormatted: string
  dueDateFormatted: string
  daysRemaining: number
}

/**
 * Genera un recordatorio de cobro respetuoso y listo para pegar en WhatsApp o correo,
 * sin envíos externos ni enlaces a terceros.
 */
export function generarMensajeCobro(params: CollectionMessageParams): string {
  const {
    companyName,
    customerName,
    invoiceNumber,
    balanceFormatted,
    dueDateFormatted,
    daysRemaining,
  } = params

  if (daysRemaining < 0) {
    const overdueDays = Math.abs(daysRemaining)
    const diasTxt = overdueDays === 1 ? '1 día' : `${overdueDays} días`
    return `Hola ${customerName}, te saludamos de ${companyName}. Te recordamos la factura ${invoiceNumber} (vencida hace ${diasTxt}, fecha ${dueDateFormatted}) con saldo pendiente de ${balanceFormatted}. Quedamos atentos para coordinar el abono. ¡Gracias!`
  }

  const estadoTxt =
    daysRemaining === 0
      ? `vence hoy (${dueDateFormatted})`
      : `vence el ${dueDateFormatted}`

  return `Hola ${customerName}, te saludamos de ${companyName}. Te recordamos la factura ${invoiceNumber} (${estadoTxt}) con saldo pendiente de ${balanceFormatted}. Quedamos atentos ante cualquier inquietud. ¡Gracias!`
}
