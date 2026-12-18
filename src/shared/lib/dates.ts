import { diffCalendarDays, toLocalYmd } from '@/domain'

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function toValidDate(date: Date | string | null | undefined): Date | null {
  if (!date) return null
  if (date instanceof Date) {
    return Number.isNaN(date.getTime()) ? null : date
  }
  const trimmed = date.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number) as [number, number, number]
    const parsed = new Date(y, m - 1, d)
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }
  const parsed = new Date(trimmed)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/**
 * Formatea una fecha o string ISO a formato estándar colombiano: dd/mm/aaaa.
 */
export function formatDate(date: Date | string | null | undefined): string {
  const d = toValidDate(date)
  if (!d) return '—'
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`
}

/**
 * Formatea una fecha con hora: dd/mm/aaaa hh:mm a. m./p. m.
 */
export function formatDateTime(date: Date | string | null | undefined): string {
  const d = toValidDate(date)
  if (!d) return '—'
  const hours24 = d.getHours()
  const hours12 = hours24 % 12 || 12
  const period = hours24 >= 12 ? 'p. m.' : 'a. m.'
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(hours12)}:${pad2(d.getMinutes())} ${period}`
}

/**
 * Retorna los días calendario restantes hasta el vencimiento (o negativos si está en mora).
 */
export function getDaysRemaining(dueDate: Date | string): number {
  const ymd =
    typeof dueDate === 'string'
      ? dueDate.slice(0, 10)
      : toLocalYmd(dueDate)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return 0
  return diffCalendarDays(toLocalYmd(), ymd)
}
