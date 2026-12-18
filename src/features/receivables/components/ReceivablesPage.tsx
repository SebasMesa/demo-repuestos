import { useState, useMemo, useId } from 'react'
import { receivablesRoute, type ReceivablesFilter } from '@/app/router'
import { PageHeader } from '@/shared/components/layout/PageHeader'
import { Card } from '@/shared/components/ui/card'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Badge } from '@/shared/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/components/ui/dialog'
import { useReceivables, useAddPayment } from '@/features/billing/hooks/useInvoices'
import { formatCOP } from '@/shared/lib/currency'
import { formatDate, getDaysRemaining } from '@/shared/lib/dates'
import { useAuthStore } from '@/stores/authStore'
import { DEMO_COMPANY, generarMensajeCobro } from '@/domain'
import { cn } from '@/shared/lib/utils'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import type { Invoice, PaymentMethod } from '@/data/schema/invoice'
import {
  Search,
  DollarSign,
  Users,
  X,
  ChevronDown,
  Copy,
  Check,
} from 'lucide-react'
import { toast } from 'sonner'

export function ReceivablesPage() {
  const search = receivablesRoute.useSearch()
  const isDesktopTable = useMediaQuery('(min-width: 900px)')
  const { user } = useAuthStore()
  const { data: receivables = [], isLoading } = useReceivables()
  const addPaymentMutation = useAddPayment()

  // Filtros sincronizados con URL (?filtro= y ?q=) sin useEffect
  const searchKey = `${search.filtro ?? 'ALL'}::${search.q ?? ''}`
  const [prevSearchKey, setPrevSearchKey] = useState(searchKey)
  const [searchQuery, setSearchQuery] = useState(search.q ?? '')
  const [trafficFilter, setTrafficFilter] = useState<ReceivablesFilter>(search.filtro ?? 'ALL')
  const [groupByCustomer, setGroupByCustomer] = useState(false)

  if (prevSearchKey !== searchKey) {
    setPrevSearchKey(searchKey)
    setTrafficFilter(search.filtro ?? 'ALL')
    setSearchQuery(search.q ?? '')
  }

  // Modal de abono
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<Invoice | null>(null)
  const [paymentAmount, setPaymentAmount] = useState<number>(0)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('TRANSFER')
  const [paymentReference, setPaymentReference] = useState('')
  const [paymentNotes, setPaymentNotes] = useState('')
  const [copiedInvoiceId, setCopiedInvoiceId] = useState<string | null>(null)

  const handleCopyReminder = async (inv: Invoice) => {
    const message = generarMensajeCobro({
      companyName: DEMO_COMPANY.name,
      customerName: inv.customerName,
      invoiceNumber: inv.number,
      balanceFormatted: formatCOP(inv.balance),
      dueDateFormatted: formatDate(inv.dueDate),
      daysRemaining: getDaysRemaining(inv.dueDate),
    })

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(message)
      } else {
        const area = document.createElement('textarea')
        area.value = message
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        document.execCommand('copy')
        document.body.removeChild(area)
      }
      setCopiedInvoiceId(inv.id)
      window.setTimeout(() => {
        setCopiedInvoiceId((prev) => (prev === inv.id ? null : prev))
      }, 1800)
      toast.success('Mensaje de cobro copiado', {
        description: `Listo para pegar en WhatsApp o correo (${inv.number}).`,
      })
    } catch {
      toast.error('No se pudo copiar al portapapeles en este navegador.')
    }
  }

  const recPaymentAmountId = useId()
  const recPaymentRefId = useId()
  const recPaymentNotesId = useId()

  const stats = useMemo(() => {
    let totalBalance = 0
    let onTrackBalance = 0
    let dueSoonBalance = 0
    let overdueBalance = 0

    let onTrackCount = 0
    let dueSoonCount = 0
    let overdueCount = 0

    receivables.forEach((inv) => {
      totalBalance += inv.balance
      const days = getDaysRemaining(inv.dueDate)

      if (days < 0) {
        overdueBalance += inv.balance
        overdueCount++
      } else if (days <= 7) {
        dueSoonBalance += inv.balance
        dueSoonCount++
      } else {
        onTrackBalance += inv.balance
        onTrackCount++
      }
    })

    return {
      totalBalance,
      onTrackBalance,
      dueSoonBalance,
      overdueBalance,
      onTrackCount,
      dueSoonCount,
      overdueCount,
      totalInvoices: receivables.length,
    }
  }, [receivables])

  const filteredReceivables = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    return receivables.filter((inv) => {
      const days = getDaysRemaining(inv.dueDate)
      let traffic: ReceivablesFilter = 'ON_TRACK'
      if (days < 0) traffic = 'OVERDUE'
      else if (days <= 7) traffic = 'DUE_SOON'

      const matchesTraffic = trafficFilter === 'ALL' || traffic === trafficFilter
      const matchesSearch =
        !q ||
        inv.number.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.customerDocNumber.toLowerCase().includes(q)

      return matchesTraffic && matchesSearch
    })
  }, [receivables, trafficFilter, searchQuery])

  const groupedByCustomer = useMemo(() => {
    const groups = new Map<
      string,
      {
        customerId: string
        customerName: string
        customerDocNumber: string
        totalBalance: number
        invoices: Invoice[]
      }
    >()

    for (const inv of filteredReceivables) {
      const existing = groups.get(inv.customerId)
      if (existing) {
        existing.totalBalance += inv.balance
        existing.invoices.push(inv)
      } else {
        groups.set(inv.customerId, {
          customerId: inv.customerId,
          customerName: inv.customerName,
          customerDocNumber: inv.customerDocNumber,
          totalBalance: inv.balance,
          invoices: [inv],
        })
      }
    }

    return Array.from(groups.values()).sort((a, b) => b.totalBalance - a.totalBalance)
  }, [filteredReceivables])

  const handleOpenPayment = (inv: Invoice) => {
    setSelectedInvoiceForPayment(inv)
    setPaymentAmount(inv.balance)
    setPaymentReference('')
    setPaymentNotes('')
  }

  const handleConfirmPayment = async () => {
    if (!selectedInvoiceForPayment) return
    if (paymentAmount <= 0 || paymentAmount > selectedInvoiceForPayment.balance) {
      toast.error('El valor del abono debe ser mayor que 0 y no superar el saldo pendiente.')
      return
    }

    try {
      await addPaymentMutation.mutateAsync({
        invoiceId: selectedInvoiceForPayment.id,
        payment: {
          amount: paymentAmount,
          method: paymentMethod,
          reference: paymentReference.trim() || undefined,
          notes: paymentNotes.trim() || undefined,
          userId: user?.id || 'usr_seller_01',
          userName: user?.name || 'Vendedor de la demo',
        },
      })
      setSelectedInvoiceForPayment(null)
    } catch {
      // Manejado en hook
    }
  }

  const renderStatusBadge = (inv: Invoice) => {
    const daysRemaining = getDaysRemaining(inv.dueDate)
    if (daysRemaining < 0) {
      return (
        <Badge variant="danger">
          Vencida · {Math.abs(daysRemaining)} d
        </Badge>
      )
    }
    if (daysRemaining <= 7) {
      return (
        <Badge variant="warning">
          {daysRemaining === 0 ? 'Vence hoy' : `Por vencer · ${daysRemaining} d`}
        </Badge>
      )
    }
    return <Badge variant="success">Al día · {daysRemaining} d</Badge>
  }

  const kpiCards: ReadonlyArray<{
    key: ReceivablesFilter
    label: string
    amount: number
    count: number
    tone: 'neutral' | 'ok' | 'warn' | 'bad'
  }> = [
    {
      key: 'ALL',
      label: 'Total cartera',
      amount: stats.totalBalance,
      count: stats.totalInvoices,
      tone: 'neutral',
    },
    {
      key: 'ON_TRACK',
      label: 'Al día',
      amount: stats.onTrackBalance,
      count: stats.onTrackCount,
      tone: 'ok',
    },
    {
      key: 'DUE_SOON',
      label: 'Por vencer',
      amount: stats.dueSoonBalance,
      count: stats.dueSoonCount,
      tone: 'warn',
    },
    {
      key: 'OVERDUE',
      label: 'Vencida',
      amount: stats.overdueBalance,
      count: stats.overdueCount,
      tone: 'bad',
    },
  ]

  return (
    <div className="space-y-4 md:space-y-5 min-w-0">
      <PageHeader
        title="Cartera"
        subtitle="Saldos pendientes, vencimientos y abonos."
      />

      {/* Los 4 totales funcionan como filtros interactivos (sección 7.2) */}
      <div
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-3"
        role="group"
        aria-label="Filtrar cartera por estado"
      >
        {kpiCards.map((card) => {
          const active = trafficFilter === card.key
          const valueColor =
            card.tone === 'ok'
              ? 'text-[var(--ok)]'
              : card.tone === 'warn'
              ? 'text-[var(--warn)]'
              : card.tone === 'bad'
              ? 'text-[var(--bad)]'
              : 'text-[var(--ink)]'

          const activeClasses =
            card.tone === 'ok'
              ? 'border-[var(--ok)] bg-[var(--ok-bg)]/45'
              : card.tone === 'warn'
              ? 'border-[var(--warn)] bg-[var(--warn-bg)]/55'
              : card.tone === 'bad'
              ? 'border-[var(--bad)] bg-[var(--bad-bg)]/55'
              : 'border-[var(--accent)] bg-[var(--accent-soft)]/55'

          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setTrafficFilter(card.key)}
              aria-pressed={active}
              className={cn(
                'text-left rounded-[10px] border bg-[var(--surface)] p-3 md:p-4 min-h-[78px] md:min-h-[88px] flex flex-col justify-between gap-1 cursor-pointer min-w-0',
                active ? activeClasses : 'border-[var(--line)] hover:border-[var(--ink-2)]/50'
              )}
            >
              <span className="text-[13px] font-medium text-[var(--ink-2)] truncate">
                {card.label}
              </span>
              <span
                className={cn(
                  'text-[17px] sm:text-[20px] font-semibold tabular-nums leading-tight tracking-[-0.015em]',
                  valueColor
                )}
              >
                {formatCOP(card.amount)}
              </span>
              <span className="text-[13px] text-[var(--ink-2)] tabular-nums">
                {card.count} {card.count === 1 ? 'factura' : 'facturas'}
              </span>
            </button>
          )
        })}
      </div>

      {/* Buscador y agrupación compactos (los 4 totales de arriba ya filtran el estado) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 min-w-0">
        <div className="relative flex-1 min-w-0 flex items-center">
          <Search
            className="absolute left-3 h-4 w-4 text-[var(--ink-2)] pointer-events-none"
            aria-hidden="true"
          />
          <Input
            type="search"
            enterKeyHint="search"
            placeholder="Buscar cliente o factura..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 pr-10"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-1 inline-flex h-10 w-10 items-center justify-center rounded-[6px] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {trafficFilter !== 'ALL' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setTrafficFilter('ALL')}
              className="min-h-[44px] md:min-h-[40px] text-[var(--ink-2)] hover:text-[var(--ink)] whitespace-nowrap"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Ver todas
            </Button>
          )}

          <Button
            type="button"
            variant={groupByCustomer ? 'default' : 'outline'}
            aria-pressed={groupByCustomer}
            onClick={() => setGroupByCustomer((prev) => !prev)}
            className="flex-1 sm:flex-none whitespace-nowrap"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            Agrupar por cliente
          </Button>
        </div>
      </div>

      {/* Vista agrupada por cliente */}
      {groupByCustomer ? (
        <div className="space-y-3">
          {isLoading ? (
            <Card className="p-8 text-center text-[14px] text-[var(--ink-2)]">
              Cargando cuentas por cobrar...
            </Card>
          ) : groupedByCustomer.length === 0 ? (
            <Card className="border-dashed p-8 text-center">
              <p className="text-[15px] font-medium text-[var(--ink)]">
                No hay saldos con este filtro
              </p>
              <p className="text-[14px] text-[var(--ink-2)] mt-1">
                Prueba con otro filtro o limpia el buscador.
              </p>
            </Card>
          ) : (
            groupedByCustomer.map((group) => (
              <Card key={group.customerId} className="overflow-hidden min-w-0">
                <div className="px-4 py-3 bg-[var(--bg)]/60 border-b border-[var(--line)] flex flex-wrap items-start justify-between gap-2 min-w-0">
                  <div className="min-w-0 flex-1">
                    <h3
                      className="font-semibold text-[15px] text-[var(--ink)] break-words"
                      title={group.customerName}
                    >
                      {group.customerName}
                    </h3>
                    <p className="text-[13px] text-[var(--ink-2)]">
                      {group.customerDocNumber} · {group.invoices.length}{' '}
                      {group.invoices.length === 1 ? 'factura abierta' : 'facturas abiertas'}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span className="text-[13px] text-[var(--ink-2)] block">Saldo total</span>
                    <span className="text-[17px] font-semibold text-[var(--ink)]">
                      {formatCOP(group.totalBalance)}
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-[var(--line)]">
                  {group.invoices.map((inv) => {
                    const isOverdue = getDaysRemaining(inv.dueDate) < 0
                    return (
                      <div
                        key={inv.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[14px] font-medium text-[var(--ink)]">
                              {inv.number}
                            </span>
                            {renderStatusBadge(inv)}
                          </div>
                          <p className="text-[13px] text-[var(--ink-2)] tabular-nums">
                            Vence {formatDate(inv.dueDate)} · Total {formatCOP(inv.total)}
                          </p>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          <div className="sm:text-right tabular-nums">
                            <span className="text-[13px] text-[var(--ink-2)] block sm:hidden">
                              Saldo pendiente
                            </span>
                            <span
                              className={cn(
                                'text-[16px] font-semibold',
                                isOverdue ? 'text-[var(--bad)]' : 'text-[var(--ink)]'
                              )}
                            >
                              {formatCOP(inv.balance)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={() => void handleCopyReminder(inv)}
                              aria-label={`Copiar mensaje de cobro ${inv.number}`}
                              title="Copiar recordatorio de cobro"
                              className="text-[var(--ink-2)] hover:text-[var(--ink)]"
                            >
                              {copiedInvoiceId === inv.id ? (
                                <Check className="h-4 w-4 text-[var(--ok)]" />
                              ) : (
                                <Copy className="h-4 w-4" />
                              )}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenPayment(inv)}
                              className="min-h-[44px] md:min-h-[38px] px-3.5 border-[var(--accent)]/40 text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                            >
                              <DollarSign className="h-4 w-4" aria-hidden="true" />
                              Abonar
                            </Button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </Card>
            ))
          )}
        </div>
      ) : !isDesktopTable ? (
        /* Lista de dos líneas en celular (< 900 px, sección 7.3) */
        <div>
            {isLoading ? (
              <Card className="p-8 text-center text-[14px] text-[var(--ink-2)]">
                Cargando cuentas por cobrar...
              </Card>
            ) : filteredReceivables.length === 0 ? (
              <Card className="border-dashed p-8 text-center">
                <p className="text-[15px] font-medium text-[var(--ink)]">
                  No hay cuentas pendientes
                </p>
                <p className="text-[14px] text-[var(--ink-2)] mt-1">
                  Prueba cambiando el filtro o limpiando la búsqueda.
                </p>
              </Card>
            ) : (
              <Card className="overflow-hidden divide-y divide-[var(--line)]">
                {filteredReceivables.map((inv) => {
                  const isOverdue = getDaysRemaining(inv.dueDate) < 0
                  return (
                    <div key={inv.id} className="p-4 space-y-2.5 min-w-0">
                      {/* Línea 1: Nombre y estado */}
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <p
                          className="text-[15px] font-semibold text-[var(--ink)] leading-snug line-clamp-2 break-words min-w-0 flex-1"
                          title={inv.customerName}
                        >
                          {inv.customerName}
                        </p>
                        {renderStatusBadge(inv)}
                      </div>

                      {/* Línea 2: Factura + vencimiento + saldo a la izquierda, copiar cobro + Abonar a la derecha */}
                      <div className="flex items-end justify-between gap-2 min-w-0">
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-[13px] text-[var(--ink-2)] tabular-nums truncate">
                            <span className="font-mono font-medium text-[var(--ink)]">{inv.number}</span> ·{' '}
                            {formatDate(inv.dueDate)}
                          </p>
                          <p
                            className={cn(
                              'text-[16px] font-semibold tabular-nums leading-tight',
                              isOverdue ? 'text-[var(--bad)]' : 'text-[var(--ink)]'
                            )}
                          >
                            {formatCOP(inv.balance)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => void handleCopyReminder(inv)}
                            aria-label={`Copiar mensaje de cobro ${inv.number}`}
                            title="Copiar recordatorio de cobro"
                            className="text-[var(--ink-2)] hover:text-[var(--ink)]"
                          >
                            {copiedInvoiceId === inv.id ? (
                              <Check className="h-4 w-4 text-[var(--ok)]" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenPayment(inv)}
                            className="min-h-[44px] px-3 border-[var(--accent)]/40 text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                          >
                            Abonar
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </Card>
            )}
        </div>
      ) : (
        /* Tabla completa en escritorio (>= 900 px) */
        <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[14px]">
                <thead className="bg-[var(--bg)]/70 border-b border-[var(--line)] text-[var(--ink-2)] text-[13px]">
                  <tr>
                    <th className="h-10 px-4 text-left font-medium">Factura</th>
                    <th className="h-10 px-4 text-left font-medium">Cliente</th>
                    <th className="h-10 px-4 text-left font-medium">Vencimiento</th>
                    <th className="h-10 px-4 text-left font-medium">Estado</th>
                    <th className="h-10 px-4 text-right font-medium">Total</th>
                    <th className="h-10 px-4 text-right font-medium">Abonado</th>
                    <th className="h-10 px-4 text-right font-medium">Saldo</th>
                    <th className="h-10 px-4 text-right font-medium">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {isLoading ? (
                    <tr>
                      <td colSpan={8} className="h-32 text-center text-[var(--ink-2)]">
                        Cargando cuentas por cobrar...
                      </td>
                    </tr>
                  ) : filteredReceivables.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="h-32 text-center text-[var(--ink-2)]">
                        No se encontraron cuentas pendientes con los filtros aplicados.
                      </td>
                    </tr>
                  ) : (
                    filteredReceivables.map((inv) => {
                      const isOverdue = getDaysRemaining(inv.dueDate) < 0
                      return (
                        <tr
                          key={inv.id}
                          className="hover:bg-[var(--surface-2)]/50 transition-colors"
                        >
                          <td className="py-3 px-4 font-mono text-[13px] font-medium text-[var(--ink)] whitespace-nowrap">
                            {inv.number}
                          </td>
                          <td className="py-3 px-4 max-w-[260px]">
                            <p
                              className="font-medium text-[var(--ink)] truncate"
                              title={inv.customerName}
                            >
                              {inv.customerName}
                            </p>
                            <p className="text-[13px] text-[var(--ink-2)]">
                              {inv.customerDocNumber}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-[var(--ink-2)] whitespace-nowrap tabular-nums">
                            {formatDate(inv.dueDate)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">{renderStatusBadge(inv)}</td>
                          <td className="py-3 px-4 text-right tabular-nums text-[var(--ink-2)] whitespace-nowrap">
                            {formatCOP(inv.total)}
                          </td>
                          <td
                            className={cn(
                              'py-3 px-4 text-right tabular-nums whitespace-nowrap',
                              inv.paidAmount > 0
                                ? 'text-[var(--ok)] font-medium'
                                : 'text-[var(--ink-2)]'
                            )}
                          >
                            {formatCOP(inv.paidAmount)}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums whitespace-nowrap">
                            <span
                              className={isOverdue ? 'text-[var(--bad)]' : 'text-[var(--ink)]'}
                            >
                              {formatCOP(inv.balance)}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => void handleCopyReminder(inv)}
                                aria-label={`Copiar mensaje de cobro ${inv.number}`}
                                title="Copiar recordatorio de cobro para WhatsApp"
                                className="min-h-[36px] min-w-[36px] h-9 w-9 text-[var(--ink-2)] hover:text-[var(--ink)]"
                              >
                                {copiedInvoiceId === inv.id ? (
                                  <Check className="h-4 w-4 text-[var(--ok)]" />
                                ) : (
                                  <Copy className="h-4 w-4" />
                                )}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleOpenPayment(inv)}
                                className="border-[var(--accent)]/40 text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                              >
                                <DollarSign className="h-4 w-4" aria-hidden="true" />
                                Abonar
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
      )}

      {/* Modal Registrar Abono (sección 7.2: "Pagar todo", valor parcial y saldo que quedará) */}
      <Dialog
        open={!!selectedInvoiceForPayment}
        onOpenChange={(open) => !open && setSelectedInvoiceForPayment(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
              Registrar abono ·{' '}
              <span className="font-mono">{selectedInvoiceForPayment?.number}</span>
            </DialogTitle>
            <DialogDescription>
              Ingresa un valor parcial o paga el saldo completo de la factura.
            </DialogDescription>
          </DialogHeader>

          {selectedInvoiceForPayment && (
            <div className="space-y-4 py-1 text-[14px]">
              <div className="p-3.5 rounded-[6px] bg-[var(--bg)]/60 space-y-1.5 border border-[var(--line)]">
                <p className="font-semibold text-[var(--ink)]">
                  {selectedInvoiceForPayment.customerName}
                </p>
                <div className="flex justify-between text-[13px] text-[var(--ink-2)]">
                  <span>Vencimiento</span>
                  <span className="tabular-nums">
                    {formatDate(selectedInvoiceForPayment.dueDate)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[var(--line)] font-semibold">
                  <span>Saldo actual</span>
                  <span className="text-[var(--warn)] tabular-nums">
                    {formatCOP(selectedInvoiceForPayment.balance)}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor={recPaymentAmountId}>Valor a abonar ($)</Label>
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => setPaymentAmount(selectedInvoiceForPayment.balance)}
                    className="text-[13px]"
                  >
                    Pagar todo
                  </Button>
                </div>
                <Input
                  id={recPaymentAmountId}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={selectedInvoiceForPayment.balance}
                  value={paymentAmount || ''}
                  onChange={(e) => setPaymentAmount(Number(e.target.value))}
                  className="text-[18px] font-semibold tabular-nums"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Medio de pago</Label>
                  <div className="relative">
                    <select
                      aria-label="Medio de pago del abono"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full min-h-[44px] md:min-h-[40px] appearance-none rounded-[6px] border border-[var(--line)] bg-[var(--surface)] pl-3 pr-9 text-[16px] md:text-[14px] text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
                    >
                      <option value="TRANSFER">Transferencia</option>
                      <option value="CASH">Efectivo</option>
                      <option value="CARD">Tarjeta</option>
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-2)]"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={recPaymentRefId}>Referencia (opcional)</Label>
                  <Input
                    id={recPaymentRefId}
                    placeholder="Ej. TR-0042"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    className="font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={recPaymentNotesId}>Observación (opcional)</Label>
                <Input
                  id={recPaymentNotesId}
                  placeholder="Ej. Abono parcial acordado"
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                />
              </div>

              <div className="pt-3 border-t border-[var(--line)] flex justify-between items-baseline font-semibold">
                <span>Saldo que quedará</span>
                <span className="text-[17px] text-[var(--accent)] tabular-nums">
                  {formatCOP(Math.max(0, selectedInvoiceForPayment.balance - paymentAmount))}
                </span>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSelectedInvoiceForPayment(null)}
              disabled={addPaymentMutation.isPending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleConfirmPayment}
              disabled={
                addPaymentMutation.isPending ||
                paymentAmount <= 0 ||
                !selectedInvoiceForPayment ||
                paymentAmount > selectedInvoiceForPayment.balance
              }
            >
              {addPaymentMutation.isPending ? 'Registrando...' : 'Confirmar abono'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
