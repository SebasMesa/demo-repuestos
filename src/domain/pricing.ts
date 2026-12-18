import type { StockHealthStatus } from '@/data/schema/product'

/** Tarifa general de IVA en Colombia. */
export const IVA_RATE = 0.19

export interface LineaVentaInput {
  quantity: number
  unitPrice: number
  discountPercentage?: number
}

export interface LineaVentaCalculada {
  quantity: number
  unitPrice: number
  discountPercentage: number
  bruto: number
  descuentoLinea: number
  base: number
  descuentoGlobalAsignado: number
  descuentoTotal: number
  baseFinal: number
  iva: number
  total: number
}

export interface ResultadoVenta {
  lineas: LineaVentaCalculada[]
  brutoTotal: number
  descuentoLineaTotal: number
  descuentoGlobalPct: number
  descuentoGlobalTotal: number
  descuentoTotal: number
  baseFinalTotal: number
  ivaTotal: number
  total: number
}

/**
 * Calcula totales de una venta en pesos enteros siguiendo exactamente la regla 4.1:
 * 1. bruto = cantidad * precio
 * 2. descuentoLinea = round(bruto * pctLinea / 100)
 * 3. base = bruto - descuentoLinea
 * 4. descuentoGlobal = round(suma(base) * pctGlobal / 100), repartido proporcionalmente
 *    por mayor residuo (Largest Remainder)
 * 5. baseFinal = base - descuentoGlobalAsignado
 * 6. iva = round(baseFinal * 0.19) por línea
 * 7. total = suma(baseFinal) + suma(iva)
 */
export function calcularVenta(
  lineas: ReadonlyArray<LineaVentaInput>,
  descuentoGlobalPct = 0
): ResultadoVenta {
  if (lineas.length === 0) {
    throw new Error('La venta debe incluir al menos un repuesto.')
  }

  if (
    !Number.isFinite(descuentoGlobalPct) ||
    descuentoGlobalPct < 0 ||
    descuentoGlobalPct > 100
  ) {
    throw new Error('El descuento global debe estar entre 0 % y 100 %.')
  }

  const preliminares = lineas.map((linea, idx) => {
    if (!Number.isInteger(linea.quantity) || linea.quantity <= 0) {
      throw new Error(`La cantidad de la línea ${idx + 1} debe ser un entero mayor que 0.`)
    }
    if (!Number.isFinite(linea.unitPrice) || linea.unitPrice < 0) {
      throw new Error(`El precio unitario de la línea ${idx + 1} no es válido.`)
    }
    const pctLinea = linea.discountPercentage ?? 0
    if (!Number.isFinite(pctLinea) || pctLinea < 0 || pctLinea > 100) {
      throw new Error(`El descuento de la línea ${idx + 1} debe estar entre 0 % y 100 %.`)
    }

    const unitPrice = Math.round(linea.unitPrice)
    const bruto = linea.quantity * unitPrice
    const descuentoLinea = Math.round((bruto * pctLinea) / 100)
    const base = bruto - descuentoLinea

    return {
      quantity: linea.quantity,
      unitPrice,
      discountPercentage: pctLinea,
      bruto,
      descuentoLinea,
      base,
    }
  })

  const brutoTotal = preliminares.reduce((acc, l) => acc + l.bruto, 0)
  const descuentoLineaTotal = preliminares.reduce((acc, l) => acc + l.descuentoLinea, 0)
  const sumaBase = preliminares.reduce((acc, l) => acc + l.base, 0)
  const descuentoGlobalTotal =
    sumaBase > 0 && descuentoGlobalPct > 0
      ? Math.round((sumaBase * descuentoGlobalPct) / 100)
      : 0

  // Reparto proporcional exacto con BigInt para evitar desbordamientos en valores altos.
  const asignados = new Array<number>(preliminares.length).fill(0)
  if (descuentoGlobalTotal > 0 && sumaBase > 0) {
    const totalBig = BigInt(descuentoGlobalTotal)
    const sumaBig = BigInt(sumaBase)
    const restos = preliminares.map((l, idx) => {
      const prod = totalBig * BigInt(l.base)
      const piso = Number(prod / sumaBig)
      const residuo = prod % sumaBig
      asignados[idx] = Math.min(l.base, piso)
      return { idx, residuo }
    })

    let faltante =
      descuentoGlobalTotal - asignados.reduce((acc, val) => acc + val, 0)

    restos.sort((a, b) => {
      if (b.residuo !== a.residuo) {
        return b.residuo > a.residuo ? 1 : -1
      }
      return a.idx - b.idx
    })

    let cursor = 0
    while (faltante > 0 && cursor < restos.length) {
      const target = restos[cursor]!
      const maxDisponible = preliminares[target.idx]!.base - asignados[target.idx]!
      if (maxDisponible > 0) {
        asignados[target.idx]! += 1
        faltante -= 1
      }
      cursor += 1
    }
  }

  const calculadas: LineaVentaCalculada[] = preliminares.map((l, idx) => {
    const descuentoGlobalAsignado = asignados[idx] ?? 0
    const descuentoTotal = l.descuentoLinea + descuentoGlobalAsignado
    const baseFinal = l.base - descuentoGlobalAsignado
    const iva = Math.round(baseFinal * IVA_RATE)
    const totalLinea = baseFinal + iva

    return {
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      discountPercentage: l.discountPercentage,
      bruto: l.bruto,
      descuentoLinea: l.descuentoLinea,
      base: l.base,
      descuentoGlobalAsignado,
      descuentoTotal,
      baseFinal,
      iva,
      total: totalLinea,
    }
  })

  const baseFinalTotal = calculadas.reduce((acc, l) => acc + l.baseFinal, 0)
  const ivaTotal = calculadas.reduce((acc, l) => acc + l.iva, 0)
  const descuentoTotal = descuentoLineaTotal + descuentoGlobalTotal

  return {
    lineas: calculadas,
    brutoTotal,
    descuentoLineaTotal,
    descuentoGlobalPct,
    descuentoGlobalTotal,
    descuentoTotal,
    baseFinalTotal,
    ivaTotal,
    total: baseFinalTotal + ivaTotal,
  }
}

/** Deriva el estado de existencia según stock actual y umbrales. */
export function calcularEstadoSaludStock(
  currentStock: number,
  minStock: number,
  maxStock: number
): StockHealthStatus {
  if (currentStock <= 0) return 'OUT_OF_STOCK'
  if (currentStock <= minStock) return 'LOW'
  if (currentStock >= maxStock) return 'OVERSTOCK'
  return 'HEALTHY'
}
