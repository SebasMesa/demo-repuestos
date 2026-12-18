import { useState, useMemo } from 'react'
import { customersRoute } from '@/app/router'
import { PageHeader } from '@/shared/components/layout/PageHeader'
import { Card, CardContent } from '@/shared/components/ui/card'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Badge } from '@/shared/components/ui/badge'
import { useCustomers } from '@/features/customers/hooks/useCustomers'
import { CustomerDetailDrawer } from './CustomerDetailDrawer'
import { CustomerFormDialog } from './CustomerFormDialog'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { formatCOP } from '@/shared/lib/currency'
import { CUSTOMER_SEGMENT_LABELS } from '@/domain'
import { cn } from '@/shared/lib/utils'
import type { Customer, CustomerSegment } from '@/data/schema/customer'
import {
  Search,
  Plus,
  Phone,
  CreditCard,
  Car,
  Eye,
  Edit2,
  ChevronDown,
  X,
} from 'lucide-react'

export function CustomersPage() {
  const search = customersRoute.useSearch()
  const isDesktopTable = useMediaQuery('(min-width: 900px)')
  const { data: customers = [], isLoading } = useCustomers()

  // Estado sincronizado con URL (?q=) sin useEffect
  const searchKey = search.q ?? ''
  const [prevSearchKey, setPrevSearchKey] = useState(searchKey)
  const [searchQuery, setSearchQuery] = useState(searchKey)
  const [selectedSegment, setSelectedSegment] = useState<CustomerSegment | 'ALL'>('ALL')
  const [hasDebtOnly, setHasDebtOnly] = useState(false)

  if (prevSearchKey !== searchKey) {
    setPrevSearchKey(searchKey)
    setSearchQuery(searchKey)
  }

  // Modales (guardamos ID para que la ficha refleje vehículos/notas recién agregados)
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null)
  const [customerToEdit, setCustomerToEdit] = useState<Customer | null>(null)
  const [showCreateDialog, setShowCreateDialog] = useState(false)

  const selectedCustomerForDetail = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  )

  const stats = useMemo(() => {
    const total = customers.length
    const withDebt = customers.filter((c) => c.usedCredit > 0)
    const totalDebt = customers.reduce((sum, c) => sum + c.usedCredit, 0)

    const segmentsCount: Record<string, number> = {}
    customers.forEach((c) => {
      segmentsCount[c.segment] = (segmentsCount[c.segment] || 0) + 1
    })

    const topSegment = (Object.entries(segmentsCount).sort((a, b) => b[1] - a[1])[0]?.[0] ||
      'WORKSHOP') as CustomerSegment

    return {
      total,
      withDebtCount: withDebt.length,
      totalDebt,
      topSegment,
    }
  }, [customers])

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const matchesSegment = selectedSegment === 'ALL' || c.segment === selectedSegment
      const matchesDebt = !hasDebtOnly || c.usedCredit > 0
      const q = searchQuery.toLowerCase().trim()
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.docNumber.includes(q) ||
        c.phone.includes(q) ||
        c.city.toLowerCase().includes(q) ||
        (c.contactPerson && c.contactPerson.toLowerCase().includes(q))

      return matchesSegment && matchesDebt && matchesSearch
    })
  }, [customers, selectedSegment, hasDebtOnly, searchQuery])

  return (
    <div className="space-y-4 md:space-y-5 min-w-0">
      <PageHeader
        title="Clientes"
        subtitle="Directorio comercial, cupos de crédito, saldos y flota."
        actions={
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setCustomerToEdit(null)
              setShowCreateDialog(true)
            }}
            className="min-h-[44px] md:min-h-[40px]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Registrar cliente
          </Button>
        }
      />

      {/* Resumen limpio sin círculos decorativos ni fuentes mono en dinero */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-3">
        <Card className="min-w-0">
          <CardContent className="p-3 md:p-4 space-y-1">
            <span className="text-[13px] font-medium text-[var(--ink-2)] block truncate">
              Total clientes
            </span>
            <p className="text-[17px] sm:text-[20px] font-semibold tabular-nums text-[var(--ink)] leading-tight tracking-[-0.015em]">
              {stats.total}
            </p>
            <span className="text-[13px] text-[var(--ink-2)] block truncate">
              Directorio activo
            </span>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardContent className="p-3 md:p-4 space-y-1">
            <span className="text-[13px] font-medium text-[var(--ink-2)] block truncate">
              Con saldo abierto
            </span>
            <p className="text-[17px] sm:text-[20px] font-semibold tabular-nums text-[var(--warn)] leading-tight tracking-[-0.015em]">
              {stats.withDebtCount}
            </p>
            <span className="text-[13px] text-[var(--ink-2)] block truncate">
              Créditos en curso
            </span>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardContent className="p-3 md:p-4 space-y-1">
            <span className="text-[13px] font-medium text-[var(--ink-2)] block truncate">
              Cartera actual
            </span>
            <p className="text-[17px] sm:text-[20px] font-semibold tabular-nums text-[var(--ink)] leading-tight tracking-[-0.015em] truncate">
              {formatCOP(stats.totalDebt)}
            </p>
            <span className="text-[13px] text-[var(--ink-2)] block truncate">
              Saldo consolidado
            </span>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardContent className="p-3 md:p-4 space-y-1">
            <span className="text-[13px] font-medium text-[var(--ink-2)] block truncate">
              Segmento principal
            </span>
            <p className="text-[17px] sm:text-[20px] font-semibold text-[var(--accent)] leading-tight truncate">
              {CUSTOMER_SEGMENT_LABELS[stats.topSegment]}
            </p>
            <span className="text-[13px] text-[var(--ink-2)] block truncate">
              Mayor participación
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Buscador y filtros */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 min-w-0">
        <div className="relative flex-1 min-w-0 flex items-center">
          <Search
            className="absolute left-3 h-4 w-4 text-[var(--ink-2)] pointer-events-none"
            aria-hidden="true"
          />
          <Input
            type="search"
            enterKeyHint="search"
            placeholder="Buscar cliente, NIT o teléfono..."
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

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative flex-1 sm:flex-none min-w-[156px]">
            <select
              aria-label="Filtrar por segmento"
              value={selectedSegment}
              onChange={(e) => setSelectedSegment(e.target.value as CustomerSegment | 'ALL')}
              className="w-full min-h-[44px] md:min-h-[40px] appearance-none rounded-[6px] border border-[var(--line)] bg-[var(--surface)] pl-3 pr-9 text-[16px] md:text-[14px] text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
            >
              <option value="ALL">Segmentos</option>
              <option value="WORKSHOP">{CUSTOMER_SEGMENT_LABELS.WORKSHOP}</option>
              <option value="CONTRACTOR">{CUSTOMER_SEGMENT_LABELS.CONTRACTOR}</option>
              <option value="INDUSTRIAL">{CUSTOMER_SEGMENT_LABELS.INDUSTRIAL}</option>
              <option value="RETAIL">{CUSTOMER_SEGMENT_LABELS.RETAIL}</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-2)]"
              aria-hidden="true"
            />
          </div>

          <Button
            type="button"
            variant={hasDebtOnly ? 'default' : 'outline'}
            aria-pressed={hasDebtOnly}
            onClick={() => setHasDebtOnly((prev) => !prev)}
            className="flex-1 sm:flex-none whitespace-nowrap"
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            Solo con saldo
          </Button>
        </div>
      </div>

      {/* Vista móvil (< 900 px): lista de dos líneas */}
      {!isDesktopTable ? (
        <div className="min-w-0">
          {isLoading ? (
            <Card className="p-8 text-center text-[14px] text-[var(--ink-2)]">
              Cargando clientes...
            </Card>
          ) : filteredCustomers.length === 0 ? (
            <Card className="border-dashed p-8 text-center">
              <p className="text-[15px] font-medium text-[var(--ink)]">
                No hay clientes con estos filtros
              </p>
              <p className="text-[14px] text-[var(--ink-2)] mt-1">
                Cambia el segmento o limpia la búsqueda para ver todo el directorio.
              </p>
            </Card>
          ) : (
            <Card className="overflow-hidden divide-y divide-[var(--line)]">
              {filteredCustomers.map((c) => {
                const hasDebt = c.usedCredit > 0
                return (
                  <div key={c.id} className="p-3.5 space-y-2.5 min-w-0">
                    {/* Línea 1: Nombre y segmento */}
                    <button
                      type="button"
                      onClick={() => setSelectedCustomerId(c.id)}
                      className="w-full text-left flex items-start justify-between gap-2 min-w-0 cursor-pointer"
                    >
                      <span
                        className="text-[15px] font-semibold text-[var(--ink)] leading-snug line-clamp-2 break-words flex-1 min-w-0"
                        title={c.name}
                      >
                        {c.name}
                      </span>
                      <Badge variant="outline">{CUSTOMER_SEGMENT_LABELS[c.segment]}</Badge>
                    </button>

                    {/* Línea 2: Documento + flota a la izquierda, deuda + acciones a la derecha */}
                    <div className="flex items-end justify-between gap-2 min-w-0">
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-[13px] text-[var(--ink-2)] truncate">
                          <span className="font-mono">{c.docNumber}</span>
                          {c.fleet.length > 0 && ` · ${c.fleet.length} veh.`}
                        </p>
                        <p
                          className={cn(
                            'text-[16px] font-semibold tabular-nums leading-tight',
                            hasDebt ? 'text-[var(--warn)]' : 'text-[var(--ink-2)]'
                          )}
                        >
                          {hasDebt
                            ? `Saldo ${formatCOP(c.usedCredit)}`
                            : c.creditLimit > 0
                            ? 'Al día'
                            : 'Contado'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => setSelectedCustomerId(c.id)}
                          aria-label={`Ver ficha de ${c.name}`}
                          title="Ver ficha y vehículos"
                          className="text-[var(--accent)] border-[var(--accent)]/40 hover:bg-[var(--accent-soft)]"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => {
                            setCustomerToEdit(c)
                            setShowCreateDialog(true)
                          }}
                          aria-label={`Editar ${c.name}`}
                          title="Editar cliente"
                          className="text-[var(--ink-2)] hover:text-[var(--ink)]"
                        >
                          <Edit2 className="h-4 w-4" />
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
        /* Vista escritorio (>= 900 px): tabla completa */
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[14px]">
              <thead className="bg-[var(--bg)]/70 border-b border-[var(--line)] text-[var(--ink-2)] text-[13px]">
                <tr>
                  <th className="h-10 px-3 text-left font-medium">Cliente</th>
                  <th className="h-10 px-3 text-left font-medium">Contacto</th>
                  <th className="h-10 px-3 text-left font-medium">Segmento</th>
                  <th className="h-10 px-3 text-left font-medium">Flota</th>
                  <th className="h-10 px-3 text-right font-medium">Cupo</th>
                  <th className="h-10 px-3 text-right font-medium">Deuda actual</th>
                  <th className="h-10 px-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="h-32 text-center text-[var(--ink-2)]">
                      Cargando directorio de clientes...
                    </td>
                  </tr>
                ) : filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="h-32 text-center text-[var(--ink-2)]">
                      No se encontraron clientes con los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((c) => {
                    const creditPct =
                      c.creditLimit > 0
                        ? Math.min(100, Math.round((c.usedCredit / c.creditLimit) * 100))
                        : 0

                    return (
                      <tr
                        key={c.id}
                        className="hover:bg-[var(--surface-2)]/50 transition-colors"
                      >
                        <td className="py-3 px-3 max-w-[230px]">
                          <p
                            className="font-medium text-[var(--ink)] truncate"
                            title={c.name}
                          >
                            {c.name}
                          </p>
                          <p className="text-[13px] text-[var(--ink-2)] truncate">
                            <span className="font-mono">{c.docType} {c.docNumber}</span>
                          </p>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <p className="text-[14px] text-[var(--ink)]">{c.city}</p>
                          <p className="text-[13px] text-[var(--ink-2)] inline-flex items-center gap-1">
                            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                            {c.phone}
                          </p>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <Badge variant="outline">{CUSTOMER_SEGMENT_LABELS[c.segment]}</Badge>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {c.fleet.length > 0 ? (
                            <Badge variant="default">
                              <Car className="h-3.5 w-3.5" aria-hidden="true" />
                              {c.fleet.length} {c.fleet.length === 1 ? 'veh.' : 'veh.'}
                            </Badge>
                          ) : (
                            <span className="text-[13px] text-[var(--ink-2)]">—</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-[var(--ink-2)] whitespace-nowrap">
                          {c.creditLimit > 0 ? formatCOP(c.creditLimit) : 'Sin cupo'}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          {c.creditLimit > 0 ? (
                            <div className="space-y-1">
                              <span
                                className={cn(
                                  'font-semibold tabular-nums block',
                                  c.usedCredit > 0 ? 'text-[var(--warn)]' : 'text-[var(--ink-2)]'
                                )}
                              >
                                {formatCOP(c.usedCredit)}
                              </span>
                              <div className="w-16 h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden ml-auto">
                                <div
                                  className={cn(
                                    'h-full rounded-full',
                                    creditPct > 80
                                      ? 'bg-[var(--bad)]'
                                      : creditPct > 50
                                      ? 'bg-[var(--warn)]'
                                      : 'bg-[var(--ok)]'
                                  )}
                                  style={{ width: `${creditPct}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <span className="text-[var(--ink-2)] tabular-nums">$ 0</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => setSelectedCustomerId(c.id)}
                              className="min-h-[36px] min-w-[36px] h-9 w-9 text-[var(--ink-2)] hover:text-[var(--ink)]"
                              title="Ver ficha y vehículos"
                              aria-label={`Ver ficha de ${c.name}`}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setCustomerToEdit(c)
                                setShowCreateDialog(true)
                              }}
                              className="min-h-[36px] min-w-[36px] h-9 w-9 text-[var(--ink-2)] hover:text-[var(--accent)]"
                              title="Editar datos del cliente"
                              aria-label={`Editar ${c.name}`}
                            >
                              <Edit2 className="h-4 w-4" />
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

      {/* Ficha del cliente */}
      <CustomerDetailDrawer
        customer={selectedCustomerForDetail}
        open={!!selectedCustomerForDetail}
        onOpenChange={(open) => !open && setSelectedCustomerId(null)}
      />

      {/* Modal Crear / Editar Cliente */}
      <CustomerFormDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        customerToEdit={customerToEdit}
      />
    </div>
  )
}
