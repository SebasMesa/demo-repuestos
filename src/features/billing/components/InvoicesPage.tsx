import { useState, useMemo, useId } from 'react'
import { invoicesRoute } from '@/app/router'
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  createColumnHelper,
  flexRender,
  type SortingState,
} from '@tanstack/react-table'
import { PageHeader } from '@/shared/components/layout/PageHeader'
import { Card, CardContent } from '@/shared/components/ui/card'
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
import {
  useInvoices,
  useCancelInvoice,
  useAddPayment,
} from '@/features/billing/hooks/useInvoices'
import { InvoicePrintModal } from './InvoicePrintModal'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { formatCOP } from '@/shared/lib/currency'
import { formatDate } from '@/shared/lib/dates'
import { INVOICE_STATUS_LABELS } from '@/domain'
import { useAuthStore } from '@/stores/authStore'
import { cn } from '@/shared/lib/utils'
import type { Invoice, InvoiceStatus, PaymentMethod } from '@/data/schema/invoice'
import {
  Search,
  Printer,
  Ban,
  DollarSign,
  AlertTriangle,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react'
import { toast } from 'sonner'

const columnHelper = createColumnHelper<Invoice>()

function renderInvoiceStatusBadge(status: InvoiceStatus) {
  const label = INVOICE_STATUS_LABELS[status]
  if (status === 'PAID') return <Badge variant="success">{label}</Badge>
  if (status === 'PARTIAL') return <Badge variant="warning">{label}</Badge>
  if (status === 'PENDING') return <Badge variant="default">{label}</Badge>
  if (status === 'OVERDUE') return <Badge variant="danger">{label}</Badge>
  return (
    <Badge variant="outline" className="line-through text-[var(--ink-2)]">
      {label}
    </Badge>
  )
}

export function InvoicesPage() {
  const search = invoicesRoute.useSearch()
  const isDesktopTable = useMediaQuery('(min-width: 900px)')
  const { user } = useAuthStore()
  const { data: invoices = [], isLoading } = useInvoices()
  const cancelInvoiceMutation = useCancelInvoice()
  const addPaymentMutation = useAddPayment()

  // Estado sincronizado con URL sin useEffect en cascada
  const searchKey = `${search.estado ?? 'ALL'}::${search.q ?? ''}`
  const [prevSearchKey, setPrevSearchKey] = useState(searchKey)
  const [sorting, setSorting] = useState<SortingState>([{ id: 'issueDate', desc: true }])
  const [globalFilter, setGlobalFilter] = useState(search.q ?? '')
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | 'ALL'>(search.estado ?? 'ALL')

  if (prevSearchKey !== searchKey) {
    setPrevSearchKey(searchKey)
    setStatusFilter(search.estado ?? 'ALL')
    setGlobalFilter(search.q ?? '')
  }

  // Modales
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = useState<Invoice | null>(null)
  const [invoiceToCancel, setInvoiceToCancel] = useState<Invoice | null>(null)
  const [cancelReason, setCancelReason] = useState('')

  const [invoiceForPayment, setInvoiceForPayment] = useState<Invoice | null>(null)
  const [paymentAmount, setPaymentAmount] = useState<number>(0)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH')
  const [paymentReference, setPaymentReference] = useState('')

  const cancelReasonId = useId()
  const paymentAmountId = useId()
  const paymentReferenceId = useId()

  // KPIs
  const stats = useMemo(() => {
    const totalInvoices = invoices.length
    const activeInvoices = invoices.filter((inv) => inv.status !== 'CANCELLED')
    const totalBilled = activeInvoices.reduce((sum, inv) => sum + inv.total, 0)
    const totalBalance = activeInvoices.reduce((sum, inv) => sum + inv.balance, 0)
    const totalCancelled = invoices.filter((inv) => inv.status === 'CANCELLED').length

    return {
      totalInvoices,
      totalBilled,
      totalBalance,
      totalCancelled,
    }
  }, [invoices])

  // Filtrado
  const filteredData = useMemo(() => {
    return invoices.filter((inv) => {
      const matchesStatus = statusFilter === 'ALL' || inv.status === statusFilter
      const q = globalFilter.toLowerCase().trim()
      const matchesSearch =
        !q ||
        inv.number.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.customerDocNumber.toLowerCase().includes(q) ||
        inv.sellerName.toLowerCase().includes(q)

      return matchesStatus && matchesSearch
    })
  }, [invoices, statusFilter, globalFilter])

  // Columnas escritorio
  const columns = useMemo(
    () => [
      columnHelper.accessor('number', {
        header: ({ column }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-3 min-h-[34px] text-[13px] font-medium text-[var(--ink-2)]"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Factura
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        ),
        cell: (info) => (
          <span className="font-mono font-medium text-[13px] text-[var(--ink)] whitespace-nowrap">
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor('issueDate', {
        header: ({ column }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-3 min-h-[34px] text-[13px] font-medium text-[var(--ink-2)]"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Emisión
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        ),
        cell: (info) => (
          <span className="text-[14px] text-[var(--ink-2)] whitespace-nowrap tabular-nums">
            {formatDate(info.getValue())}
          </span>
        ),
      }),
      columnHelper.accessor('customerName', {
        header: 'Cliente',
        cell: (info) => {
          const inv = info.row.original
          return (
            <div className="max-w-[230px] min-w-0">
              <p className="font-medium text-[14px] text-[var(--ink)] truncate" title={inv.customerName}>
                {inv.customerName}
              </p>
              <p className="text-[13px] text-[var(--ink-2)] font-mono truncate">
                {inv.customerDocNumber}
              </p>
            </div>
          )
        },
      }),
      columnHelper.accessor('total', {
        header: ({ column }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto -mr-3 min-h-[34px] text-[13px] font-medium text-[var(--ink-2)]"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Total
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        ),
        cell: (info) => (
          <div className="text-right font-semibold text-[14px] text-[var(--ink)] tabular-nums whitespace-nowrap">
            {formatCOP(info.getValue())}
          </div>
        ),
      }),
      columnHelper.accessor('balance', {
        header: () => <span className="text-right block">Saldo</span>,
        cell: (info) => {
          const balance = info.getValue()
          const isOverdue = info.row.original.isOverdue

          if (info.row.original.status === 'CANCELLED') {
            return (
              <div className="text-right text-[14px] text-[var(--ink-2)] line-through tabular-nums whitespace-nowrap">
                $ 0
              </div>
            )
          }

          if (balance <= 0) {
            return (
              <div className="text-right text-[14px] text-[var(--ink-2)] tabular-nums whitespace-nowrap">
                $ 0
              </div>
            )
          }

          return (
            <div
              className={cn(
                'text-right text-[14px] font-semibold tabular-nums whitespace-nowrap',
                isOverdue ? 'text-[var(--bad)]' : 'text-[var(--warn)]'
              )}
            >
              {formatCOP(balance)}
            </div>
          )
        },
      }),
      columnHelper.accessor('status', {
        header: 'Estado',
        cell: (info) => renderInvoiceStatusBadge(info.getValue()),
      }),
      columnHelper.display({
        id: 'actions',
        header: () => <span className="text-right block">Acciones</span>,
        cell: (info) => {
          const inv = info.row.original
          const canCancel = inv.status !== 'CANCELLED'
          const canPay = inv.status !== 'CANCELLED' && inv.balance > 0

          return (
            <div className="flex items-center justify-end gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setSelectedInvoiceForPrint(inv)}
                className="min-h-[36px] min-w-[36px] h-9 w-9 text-[var(--ink-2)] hover:text-[var(--ink)]"
                title="Ver e imprimir comprobante"
                aria-label={`Ver comprobante ${inv.number}`}
              >
                <Printer className="h-4 w-4" />
              </Button>

              {canPay && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setInvoiceForPayment(inv)
                    setPaymentAmount(inv.balance)
                  }}
                  className="min-h-[36px] min-w-[36px] h-9 w-9 text-[var(--ok)] hover:bg-[var(--ok-bg)]"
                  title="Registrar abono"
                  aria-label={`Abonar a ${inv.number}`}
                >
                  <DollarSign className="h-4 w-4" />
                </Button>
              )}

              {canCancel && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setInvoiceToCancel(inv)
                    setCancelReason('')
                  }}
                  className="min-h-[36px] min-w-[36px] h-9 w-9 text-[var(--ink-2)] hover:text-[var(--bad)] hover:bg-[var(--bad-bg)]"
                  title="Anular factura y devolver inventario"
                  aria-label={`Anular ${inv.number}`}
                >
                  <Ban className="h-4 w-4" />
                </Button>
              )}
            </div>
          )
        },
      }),
    ],
    []
  )

  const table = useReactTable({
    data: filteredData,
    columns,
    state: {
      sorting,
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    initialState: {
      pagination: {
        pageSize: 10,
      },
    },
  })

  const paginatedRows = table.getRowModel().rows

  const handleConfirmCancel = async () => {
    if (!invoiceToCancel) return
    if (!cancelReason.trim()) {
      toast.error('Escribe el motivo de la anulación para continuar.')
      return
    }

    try {
      await cancelInvoiceMutation.mutateAsync({
        invoiceId: invoiceToCancel.id,
        reason: cancelReason.trim(),
        userId: user?.id || 'usr_admin_01',
        userName: user?.name || 'Admin de la demo',
      })
      setInvoiceToCancel(null)
    } catch {
      // Manejado en hook
    }
  }

  const handleConfirmPayment = async () => {
    if (!invoiceForPayment) return
    if (paymentAmount <= 0 || paymentAmount > invoiceForPayment.balance) {
      toast.error('El valor del abono debe ser mayor que 0 y no superar el saldo pendiente.')
      return
    }

    try {
      await addPaymentMutation.mutateAsync({
        invoiceId: invoiceForPayment.id,
        payment: {
          amount: paymentAmount,
          method: paymentMethod,
          reference: paymentReference.trim() || undefined,
          userId: user?.id || 'usr_seller_01',
          userName: user?.name || 'Vendedor de la demo',
        },
      })
      setInvoiceForPayment(null)
      setPaymentReference('')
    } catch {
      // Manejado en hook
    }
  }

  return (
    <div className="space-y-4 md:space-y-5 min-w-0">
      <PageHeader
        title="Facturas"
        subtitle="Comprobantes emitidos, abonos registrados y anulaciones."
      />

      {/* Resumen limpio sin círculos decorativos ni fuentes mono en dinero */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-3">
        <Card className="min-w-0">
          <CardContent className="p-3 md:p-4 space-y-1">
            <span className="text-[13px] font-medium text-[var(--ink-2)] block truncate">
              Total facturado
            </span>
            <p className="text-[17px] sm:text-[20px] font-semibold tabular-nums text-[var(--ink)] leading-tight tracking-[-0.015em] truncate">
              {formatCOP(stats.totalBilled)}
            </p>
            <span className="text-[13px] text-[var(--ink-2)] block truncate">
              Ventas activas
            </span>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardContent className="p-3 md:p-4 space-y-1">
            <span className="text-[13px] font-medium text-[var(--ink-2)] block truncate">
              Emitidas
            </span>
            <p className="text-[17px] sm:text-[20px] font-semibold tabular-nums text-[var(--ink)] leading-tight tracking-[-0.015em]">
              {stats.totalInvoices}
            </p>
            <span className="text-[13px] text-[var(--ink-2)] block truncate">
              Comprobantes totales
            </span>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardContent className="p-3 md:p-4 space-y-1">
            <span className="text-[13px] font-medium text-[var(--ink-2)] block truncate">
              Saldo pendiente
            </span>
            <p className="text-[17px] sm:text-[20px] font-semibold tabular-nums text-[var(--warn)] leading-tight tracking-[-0.015em] truncate">
              {formatCOP(stats.totalBalance)}
            </p>
            <span className="text-[13px] text-[var(--ink-2)] block truncate">
              Por cobrar
            </span>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardContent className="p-3 md:p-4 space-y-1">
            <span className="text-[13px] font-medium text-[var(--ink-2)] block truncate">
              Anuladas
            </span>
            <p className="text-[17px] sm:text-[20px] font-semibold tabular-nums text-[var(--ink-2)] leading-tight tracking-[-0.015em]">
              {stats.totalCancelled}
            </p>
            <span className="text-[13px] text-[var(--ink-2)] block truncate">
              Devueltas a bodega
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Buscador y filtro de estado */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 min-w-0">
        <div className="relative flex-1 min-w-0 flex items-center">
          <Search
            className="absolute left-3 h-4 w-4 text-[var(--ink-2)] pointer-events-none"
            aria-hidden="true"
          />
          <Input
            type="search"
            enterKeyHint="search"
            placeholder="Buscar factura, cliente o NIT..."
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            className="pl-10 pr-10"
          />
          {globalFilter && (
            <button
              type="button"
              onClick={() => setGlobalFilter('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-1 inline-flex h-10 w-10 items-center justify-center rounded-[6px] text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="relative sm:w-52 shrink-0">
          <select
            aria-label="Filtrar facturas por estado"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as InvoiceStatus | 'ALL')}
            className="w-full min-h-[44px] md:min-h-[40px] appearance-none rounded-[6px] border border-[var(--line)] bg-[var(--surface)] pl-3 pr-9 text-[16px] md:text-[14px] text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
          >
            <option value="ALL">Todos los estados</option>
            <option value="PAID">{INVOICE_STATUS_LABELS.PAID}</option>
            <option value="PARTIAL">{INVOICE_STATUS_LABELS.PARTIAL}</option>
            <option value="PENDING">{INVOICE_STATUS_LABELS.PENDING}</option>
            <option value="OVERDUE">{INVOICE_STATUS_LABELS.OVERDUE}</option>
            <option value="CANCELLED">{INVOICE_STATUS_LABELS.CANCELLED}</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-2)]"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Vista móvil (< 900 px): lista de dos líneas */}
      {!isDesktopTable ? (
        <div className="space-y-3 min-w-0">
          {isLoading ? (
            <Card className="p-8 text-center text-[14px] text-[var(--ink-2)]">
              Cargando facturas...
            </Card>
          ) : paginatedRows.length === 0 ? (
            <Card className="border-dashed p-8 text-center">
              <p className="text-[15px] font-medium text-[var(--ink)]">
                No hay facturas con este filtro
              </p>
              <p className="text-[14px] text-[var(--ink-2)] mt-1">
                Prueba cambiando el estado o limpiando la búsqueda.
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden divide-y divide-[var(--line)]">
              {paginatedRows.map((row) => {
                const inv = row.original
                const canCancel = inv.status !== 'CANCELLED'
                const canPay = inv.status !== 'CANCELLED' && inv.balance > 0

                return (
                  <div key={inv.id} className="p-3.5 space-y-2.5 min-w-0">
                    {/* Línea 1: Cliente y estado */}
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <p
                        className="text-[15px] font-semibold text-[var(--ink)] leading-snug line-clamp-2 break-words flex-1 min-w-0"
                        title={inv.customerName}
                      >
                        {inv.customerName}
                      </p>
                      {renderInvoiceStatusBadge(inv.status)}
                    </div>

                    {/* Línea 2: Factura + fecha a la izquierda, total/saldo + acciones a la derecha */}
                    <div className="flex items-end justify-between gap-2 min-w-0">
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-mono text-[13px] font-medium text-[var(--ink-2)] truncate">
                          {inv.number} · {formatDate(inv.issueDate)}
                        </p>
                        <p className="text-[16px] font-semibold text-[var(--ink)] tabular-nums leading-tight whitespace-nowrap">
                          {formatCOP(inv.total)}
                        </p>
                        {inv.balance > 0 && inv.status !== 'CANCELLED' && (
                          <p
                            className={cn(
                              'text-[13px] font-medium tabular-nums whitespace-nowrap',
                              inv.isOverdue ? 'text-[var(--bad)]' : 'text-[var(--warn)]'
                            )}
                          >
                            Saldo {formatCOP(inv.balance)}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => setSelectedInvoiceForPrint(inv)}
                          aria-label={`Ver comprobante ${inv.number}`}
                          title="Ver comprobante"
                          className="text-[var(--ink-2)] hover:text-[var(--ink)]"
                        >
                          <Printer className="h-4 w-4" />
                        </Button>
                        {canPay && (
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => {
                              setInvoiceForPayment(inv)
                              setPaymentAmount(inv.balance)
                            }}
                            aria-label={`Abonar a ${inv.number}`}
                            title="Registrar abono"
                            className="text-[var(--ok)] border-[var(--ok)]/40 hover:bg-[var(--ok-bg)]"
                          >
                            <DollarSign className="h-4 w-4" />
                          </Button>
                        )}
                        {canCancel && (
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => {
                              setInvoiceToCancel(inv)
                              setCancelReason('')
                            }}
                            aria-label={`Anular ${inv.number}`}
                            title="Anular factura"
                            className="text-[var(--ink-2)] hover:text-[var(--bad)]"
                          >
                            <Ban className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}

              {/* Paginación móvil */}
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[var(--bg)]/50 text-[13px] text-[var(--ink-2)]">
                <span className="tabular-nums">
                  Pág. {table.getState().pagination.pageIndex + 1} de {table.getPageCount() || 1} ({filteredData.length})
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => table.previousPage()}
                    disabled={!table.getCanPreviousPage()}
                    aria-label="Página anterior"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => table.nextPage()}
                    disabled={!table.getCanNextPage()}
                    aria-label="Página siguiente"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </div>
      ) : (
        /* Vista escritorio (>= 900 px): tabla completa */
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead className="bg-[var(--bg)]/70 border-b border-[var(--line)] text-[var(--ink-2)] text-[13px]">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <th key={header.id} className="h-10 px-4 text-left font-medium">
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {isLoading ? (
                  <tr>
                    <td colSpan={columns.length} className="h-32 text-center text-[var(--ink-2)]">
                      Cargando facturas...
                    </td>
                  </tr>
                ) : paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} className="h-32 text-center text-[var(--ink-2)]">
                      No hay facturas con este filtro.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-[var(--surface-2)]/50 transition-colors"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="py-3 px-4">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-[var(--line)] bg-[var(--bg)]/50 flex items-center justify-between text-[13px] text-[var(--ink-2)]">
            <span className="tabular-nums">
              Página {table.getState().pagination.pageIndex + 1} de {table.getPageCount() || 1} ({filteredData.length} facturas)
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                Anterior
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                Siguiente
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Modal de comprobante */}
      <InvoicePrintModal
        open={!!selectedInvoiceForPrint}
        onOpenChange={(open) => {
          if (!open) setSelectedInvoiceForPrint(null)
        }}
        invoice={selectedInvoiceForPrint}
      />

      {/* Diálogo de Anulación de Factura */}
      <Dialog open={!!invoiceToCancel} onOpenChange={(open) => !open && setInvoiceToCancel(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[var(--bad)]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              Anular factura <span className="font-mono">{invoiceToCancel?.number}</span>
            </DialogTitle>
            <DialogDescription>
              Anular devuelve las unidades vendidas al inventario y cierra el saldo pendiente.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-1 text-[14px]">
            {invoiceToCancel && invoiceToCancel.paidAmount > 0 ? (
              <div className="p-3 rounded-[6px] bg-[var(--warn-bg)] border border-[var(--warn)]/30 text-[var(--warn)] space-y-1">
                <p className="font-semibold">No se puede anular esta factura</p>
                <p>
                  Ya tiene abonos registrados ({formatCOP(invoiceToCancel.paidAmount)}). En esta
                  demo solo se anulan facturas sin abonos previos.
                </p>
              </div>
            ) : (
              <>
                <div className="p-3 rounded-[6px] bg-[var(--bg)]/60 border border-[var(--line)] space-y-1 text-[13px]">
                  <p className="font-medium text-[var(--ink)]">{invoiceToCancel?.customerName}</p>
                  <p className="text-[var(--ink-2)] tabular-nums">
                    Total {formatCOP(invoiceToCancel?.total || 0)} · {invoiceToCancel?.items.length}{' '}
                    {invoiceToCancel?.items.length === 1 ? 'ítem' : 'ítems'} por devolver
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={cancelReasonId}>Motivo de anulación (obligatorio)</Label>
                  <Input
                    id={cancelReasonId}
                    placeholder="Ej. Devolución de mercancía o error de cobro"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                  />
                </div>
              </>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setInvoiceToCancel(null)}
              disabled={cancelInvoiceMutation.isPending}
            >
              Cerrar
            </Button>
            {(!invoiceToCancel || invoiceToCancel.paidAmount === 0) && (
              <Button
                type="button"
                variant="destructive"
                onClick={handleConfirmCancel}
                disabled={cancelInvoiceMutation.isPending || !cancelReason.trim()}
              >
                {cancelInvoiceMutation.isPending ? 'Anulando...' : 'Confirmar anulación'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo para Registrar Abono a Factura */}
      <Dialog open={!!invoiceForPayment} onOpenChange={(open) => !open && setInvoiceForPayment(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
              Registrar abono · <span className="font-mono">{invoiceForPayment?.number}</span>
            </DialogTitle>
            <DialogDescription>
              Ingresa un pago parcial o liquida el saldo completo de la factura.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-1 text-[14px]">
            <div className="p-3.5 rounded-[6px] bg-[var(--bg)]/60 border border-[var(--line)] space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--ink-2)]">Cliente</span>
                <span className="font-semibold text-[var(--ink)] truncate">
                  {invoiceForPayment?.customerName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--ink-2)]">Total factura</span>
                <span className="tabular-nums text-[var(--ink)]">
                  {formatCOP(invoiceForPayment?.total || 0)}
                </span>
              </div>
              <div className="flex justify-between gap-2 pt-1.5 border-t border-[var(--line)] font-semibold">
                <span>Saldo pendiente</span>
                <span className="text-[var(--warn)] tabular-nums">
                  {formatCOP(invoiceForPayment?.balance || 0)}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={paymentAmountId}>Valor a abonar ($)</Label>
                {invoiceForPayment && (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={() => setPaymentAmount(invoiceForPayment.balance)}
                    className="text-[13px]"
                  >
                    Pagar todo
                  </Button>
                )}
              </div>
              <Input
                id={paymentAmountId}
                type="number"
                inputMode="numeric"
                min={1}
                max={invoiceForPayment?.balance || 0}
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
                    className="w-full min-h-[44px] md:min-h-[40px] appearance-none rounded-[6px] border border-[var(--line)] bg-[var(--surface)] pl-3 pr-9 text-[16px] md:text-[14px] text-[var(--ink)] cursor-pointer"
                  >
                    <option value="CASH">Efectivo</option>
                    <option value="TRANSFER">Transferencia</option>
                    <option value="CARD">Tarjeta</option>
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-2)]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={paymentReferenceId}>Referencia (opcional)</Label>
                <Input
                  id={paymentReferenceId}
                  placeholder="Ej. TR-0042"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--line)] flex justify-between items-baseline font-semibold">
              <span>Saldo que quedará</span>
              <span className="text-[17px] text-[var(--accent)] tabular-nums">
                {formatCOP(Math.max(0, (invoiceForPayment?.balance || 0) - paymentAmount))}
              </span>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setInvoiceForPayment(null)}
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
                paymentAmount > (invoiceForPayment?.balance || 0)
              }
            >
              {addPaymentMutation.isPending ? 'Guardando...' : 'Confirmar abono'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
