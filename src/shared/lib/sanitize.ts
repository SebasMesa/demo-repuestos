/**
 * Sanitiza texto de entrada de usuario para prevenir ataques XSS y caracteres maliciosos.
 * Remueve etiquetas HTML y scripts sospechosos.
 */
export function sanitizeText(input: string | null | undefined): string {
  if (!input) return ''
  
  return input
    .replace(/[<>]/g, '') // Elimina < y >
    .replace(/javascript:/gi, '')
    .replace(/on\w+=/gi, '')
    .trim()
}

/**
 * Escapa celdas CSV y neutraliza prefijos de fórmulas (=, +, -, @, tab, cr)
 * para prevenir CSV Formula Injection al abrir en hojas de cálculo.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '""'
  const raw = String(value)
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return `"${safe.replace(/"/g, '""')}"`
}
