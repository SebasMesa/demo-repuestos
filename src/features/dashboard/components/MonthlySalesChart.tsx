import { useState } from 'react'
import { formatCOP } from '@/shared/lib/currency'
import type { MonthlySalesPoint } from '@/domain/dashboard'

interface MonthlySalesChartProps {
  data: ReadonlyArray<MonthlySalesPoint>
  isLoading?: boolean
}

function formatAxisTick(value: number): string {
  if (value <= 0) return '$ 0'
  if (value >= 1_000_000) {
    const millions = value / 1_000_000
    const formatted =
      millions >= 10 ? Math.round(millions).toString() : millions.toFixed(1).replace('.0', '')
    return `$ ${formatted}M`
  }
  if (value >= 1_000) {
    return `$ ${Math.round(value / 1_000)}K`
  }
  return `$ ${value}`
}

function computeNiceMax(rawMax: number): number {
  if (rawMax <= 0) return 1_000_000
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)))
  const normalized = rawMax / magnitude
  const step =
    normalized <= 1.2
      ? 1.2
      : normalized <= 2
      ? 2
      : normalized <= 2.5
      ? 2.5
      : normalized <= 5
      ? 5
      : 10
  return Math.ceil(step * magnitude)
}

/**
 * Gráfica única de ventas mensuales en SVG accesible (sin dependencia de Recharts).
 * Todos los valores se calculan directamente desde las facturas reales de la demo (F7).
 */
export function MonthlySalesChart({ data, isLoading = false }: MonthlySalesChartProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)

  if (isLoading) {
    return (
      <div className="h-[220px] w-full rounded-[6px] bg-[var(--surface-2)]/60 flex items-center justify-center text-[14px] text-[var(--ink-2)]">
        Calculando ventas mensuales...
      </div>
    )
  }

  const maxRaw = data.reduce((max, item) => Math.max(max, item.total), 0)
  if (data.length === 0 || maxRaw <= 0) {
    return (
      <div className="h-[220px] w-full rounded-[6px] border border-dashed border-[var(--line)] flex items-center justify-center text-[14px] text-[var(--ink-2)] px-4 text-center">
        No hay ventas registradas en los últimos 6 meses.
      </div>
    )
  }

  const activeIndex = selectedIndex !== null && data[selectedIndex] ? selectedIndex : data.length - 1
  const activePoint = data[activeIndex]!
  const yMax = computeNiceMax(maxRaw)
  const ticks = [0, Math.round(yMax / 2), yMax]

  // Dimensiones internas del lienzo SVG (textos en 13px para nitidez en móvil y escritorio)
  const width = 560
  const height = 216
  const padLeft = 64
  const padRight = 14
  const padTop = 14
  const padBottom = 34
  const plotWidth = width - padLeft - padRight
  const plotHeight = height - padTop - padBottom
  const slotWidth = plotWidth / data.length
  const barWidth = Math.min(46, slotWidth * 0.54)

  return (
    <div className="space-y-3 min-w-0">
      {/* Lectura puntual del mes activo (accesible en escritorio, teclado y móvil) */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-[6px] bg-[var(--bg)]/60 border border-[var(--line)] px-3 py-2 text-[13px]">
        <span className="font-medium capitalize text-[var(--ink-2)]">
          {activePoint.fullLabel}
        </span>
        <div className="flex items-baseline gap-2 tabular-nums">
          <span className="font-semibold text-[16px] text-[var(--ink)]">
            {formatCOP(activePoint.total)}
          </span>
          <span className="text-[var(--ink-2)]">
            ({activePoint.invoiceCount}{' '}
            {activePoint.invoiceCount === 1 ? 'factura' : 'facturas'})
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[210px] select-none overflow-visible"
        role="img"
        aria-label={`Ventas mensuales de los últimos ${data.length} meses`}
      >
        {/* Líneas guía horizontales */}
        {ticks.map((tick) => {
          const y = padTop + plotHeight - (tick / yMax) * plotHeight
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="var(--line)"
                strokeDasharray={tick === 0 ? undefined : '3 3'}
                strokeWidth={1}
              />
              <text
                x={padLeft - 10}
                y={y + 4}
                textAnchor="end"
                fill="var(--ink-2)"
                fontSize="13"
                className="tabular-nums"
              >
                {formatAxisTick(tick)}
              </text>
            </g>
          )
        })}

        {/* Barras mensuales */}
        {data.map((point, index) => {
          const barHeight = Math.max(3, (point.total / yMax) * plotHeight)
          const x = padLeft + index * slotWidth + (slotWidth - barWidth) / 2
          const y = padTop + plotHeight - barHeight
          const isSelected = index === activeIndex

          return (
            <g
              key={point.monthKey}
              role="button"
              tabIndex={0}
              aria-label={`${point.fullLabel}: ${formatCOP(point.total)}, ${point.invoiceCount} facturas`}
              onMouseEnter={() => setSelectedIndex(index)}
              onFocus={() => setSelectedIndex(index)}
              onClick={() => setSelectedIndex(index)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') {
                  e.preventDefault()
                  setSelectedIndex((index + 1) % data.length)
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault()
                  setSelectedIndex((index - 1 + data.length) % data.length)
                } else if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  setSelectedIndex(index)
                }
              }}
              className="cursor-pointer outline-none"
            >
              {/* Área táctil amplia por columna */}
              <rect
                x={padLeft + index * slotWidth}
                y={padTop}
                width={slotWidth}
                height={plotHeight + padBottom}
                fill="transparent"
              />
              {point.total > 0 && (
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={5}
                  fill="var(--accent)"
                  opacity={isSelected ? 1 : 0.42}
                  className="transition-opacity duration-150"
                />
              )}
              <text
                x={x + barWidth / 2}
                y={height - 8}
                textAnchor="middle"
                fill={isSelected ? 'var(--ink)' : 'var(--ink-2)'}
                fontSize="13"
                fontWeight={isSelected ? 600 : 400}
              >
                {point.label}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
