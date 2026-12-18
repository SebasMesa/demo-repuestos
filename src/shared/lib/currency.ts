/**
 * Formatea valores numéricos a formato de moneda Peso Colombiano (COP).
 * Regla: Sin decimales, símbolo $ con espacio, separador de miles con punto: "$ 1.250.000".
 */
export function formatCOP(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return '$ 0'
  }

  // Redondear a entero para moneda COP
  const rounded = Math.round(amount)
  
  // Formatear separador de miles con punto
  const formattedNumber = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')

  const sign = rounded < 0 ? '-' : ''
  return `${sign}$ ${formattedNumber}`
}

/**
 * Parsea un string con formato COP o numérico a número entero limpio.
 */
export function parseCOP(value: string): number {
  if (!value) return 0
  const clean = value.replace(/[^0-9-]/g, '')
  const parsed = parseInt(clean, 10)
  return isNaN(parsed) ? 0 : parsed
}
