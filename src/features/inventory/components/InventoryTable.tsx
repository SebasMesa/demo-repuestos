import { useState, useMemo } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  createColumnHelper,
  type SortingState,
  type VisibilityState,
  flexRender,
} from '@tanstack/react-table'
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table'
import { Card } from '@/shared/components/ui/card'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/dropdown-menu'
import { StockHealthBadge } from './StockHealthBadge'
import { PhysicalLocationBadge } from './PhysicalLocationBadge'
import { ProductCategoryIcon } from '@/shared/components/ProductCategoryIcon'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { formatCOP } from '@/shared/lib/currency'
import { escapeCsvCell } from '@/shared/lib/sanitize'
import { useAuthStore } from '@/stores/authStore'
import { CATEGORY_LABELS } from '@/domain'
import type { Product, StockHealthStatus, TechnicalCategory } from '@/data/schema/product'
import {
  Search,
  SlidersHorizontal,
  Eye,
  History,
  Scale,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  PackageX,
  FileSpreadsheet,
  X,
} from 'lucide-react'
import { toast } from 'sonner'

interface InventoryTableProps {
  products: Product[]
  isLoading?: boolean
  selectedStatus: StockHealthStatus | 'ALL'
  onStatusChange: (status: StockHealthStatus | 'ALL') => void
  initialQuery?: string
  onSelectProduct: (product: Product) => void
  onOpenAdjustment: (product: Product) => void
  onOpenKardex: (product: Product) => void
  onOpenCreate: () => void
}

const COLUMN_LABELS: Record<string, string> = {
  sku: 'SKU / OEM',
  technicalName: 'Repuesto y aplicación',
  location: 'Ubicación',
  currentStock: 'Existencias',
  averageCost: 'Costo promedio',
  publicPrice: 'Precios (público / mayorista)',
  actions: 'Acciones',
}

const CATEGORY_ENTRIES = Object.entries(CATEGORY_LABELS) as Array<[TechnicalCategory, string]>
const columnHelper = createColumnHelper<Product>()

export function InventoryTable({
  products,
  isLoading = false,
  selectedStatus,
  onStatusChange,
  initialQuery = '',
  onSelectProduct,
  onOpenAdjustment,
  onOpenKardex,
  onOpenCreate,
}: InventoryTableProps) {
  const isAdmin = useAuthStore((s) => s.user?.role === 'ADMIN')
  const isDesktopTable = useMediaQuery('(min-width: 900px)')

  const [globalFilter, setGlobalFilter] = useState(initialQuery)
  const [sorting, setSorting] = useState<SortingState>([])
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({
    sku: true,
    technicalName: true,
    location: true,
    currentStock: true,
    averageCost: true,
    publicPrice: true,
    actions: true,
  })

  // Filtrado compuesto
  const filteredData = useMemo(() => {
    return products.filter((item) => {
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) {
        return false
      }
      if (selectedStatus !== 'ALL') {
        if (selectedStatus === 'HEALTHY') {
          if (item.currentStock <= item.minStock) return false
        } else if (selectedStatus === 'LOW') {
          if (!(item.currentStock > 0 && item.currentStock <= item.minStock)) return false
        } else if (selectedStatus === 'OUT_OF_STOCK') {
          if (item.currentStock !== 0) return false
        } else if (item.healthStatus !== selectedStatus) {
          return false
        }
      }
      if (globalFilter.trim()) {
        const q = globalFilter.toLowerCase().trim()
        const match =
          item.technicalName.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q) ||
          item.oemCode.toLowerCase().includes(q) ||
          item.brand.toLowerCase().includes(q) ||
          item.compatibleModels.some((m) => m.toLowerCase().includes(q))
        if (!match) return false
      }
      return true
    })
  }, [products, selectedCategory, selectedStatus, globalFilter])

  // Exportar a CSV (costos solo para administrador y celdas sanitizadas contra fórmulas)
  const handleExportCSV = () => {
    const headers = [
      'SKU',
      'OEM',
      'Nombre técnico',
      'Marca',
      'Categoría',
      'Existencias',
      'Ubicación',
      ...(isAdmin ? ['Costo promedio'] : []),
      'Precio público',
      'Precio mayorista',
    ]
    const rows = filteredData.map((p) => [
      escapeCsvCell(p.sku),
      escapeCsvCell(p.oemCode),
      escapeCsvCell(p.technicalName),
      escapeCsvCell(p.brand),
      escapeCsvCell(CATEGORY_LABELS[p.category]),
      escapeCsvCell(p.currentStock),
      escapeCsvCell(`${p.location.rack}-${p.location.shelf}-${p.location.level}-${p.location.bin}`),
      ...(isAdmin ? [escapeCsvCell(p.averageCost)] : []),
      escapeCsvCell(p.publicPrice),
      escapeCsvCell(p.wholesalePrice),
    ])

    const csvText =
      '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `inventario_repuestos_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success('Inventario exportado a CSV.')
  }

  // Definición de columnas tipadas para escritorio (>= 900 px)
  const columns = useMemo(
    () => [
      columnHelper.accessor('sku', {
        id: 'sku',
        header: ({ column }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            className="-ml-3 min-h-[34px] text-[13px] font-medium text-[var(--ink-2)]"
          >
            <span>SKU / OEM</span>
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        ),
        cell: (info) => {
          const prod = info.row.original
          return (
            <div className="space-y-0.5 whitespace-nowrap">
              <span className="font-mono text-[13px] font-medium text-[var(--ink)] block">
                {prod.sku}
              </span>
              <span className="font-mono text-[13px] text-[var(--ink-2)] block">
                {prod.oemCode}
              </span>
            </div>
          )
        },
      }),

      columnHelper.accessor('technicalName', {
        id: 'technicalName',
        header: ({ column }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            className="-ml-3 min-h-[34px] text-[13px] font-medium text-[var(--ink-2)]"
          >
            <span>Repuesto y aplicación</span>
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        ),
        cell: (info) => {
          const prod = info.row.original
          return (
            <div className="flex items-start gap-2 max-w-[185px] xl:max-w-[235px] min-w-0">
              <ProductCategoryIcon
                category={prod.category}
                size="sm"
                className="mt-0.5 shrink-0 text-[var(--ink-2)]"
              />
              <div className="min-w-0 space-y-0.5">
                <span
                  className="font-medium text-[14px] text-[var(--ink)] block truncate"
                  title={prod.technicalName}
                >
                  {prod.technicalName}
                </span>
                <span className="text-[13px] text-[var(--ink-2)] block truncate">
                  {prod.brand} · {prod.compatibleModels[0] || 'Aplicación general'}
                </span>
              </div>
            </div>
          )
        },
      }),

      columnHelper.accessor((row) => `${row.location.rack}-${row.location.bin}`, {
        id: 'location',
        header: 'Ubicación',
        cell: (info) => <PhysicalLocationBadge location={info.row.original.location} compact />,
      }),

      columnHelper.accessor('currentStock', {
        id: 'currentStock',
        header: ({ column }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            className="-ml-3 min-h-[34px] text-[13px] font-medium text-[var(--ink-2)]"
          >
            <span>Existencias</span>
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        ),
        cell: (info) => {
          const prod = info.row.original
          return <StockHealthBadge status={prod.healthStatus} currentStock={prod.currentStock} />
        },
      }),

      ...(isAdmin
        ? [
            columnHelper.accessor('averageCost', {
              id: 'averageCost',
              header: () => <span className="text-right block">Costo prom.</span>,
              cell: (info) => (
                <div className="text-right text-[14px] tabular-nums text-[var(--ink-2)] whitespace-nowrap">
                  {formatCOP(info.getValue())}
                </div>
              ),
            }),
          ]
        : []),

      columnHelper.accessor('publicPrice', {
        id: 'publicPrice',
        header: () => <span className="text-right block">Precios</span>,
        cell: (info) => {
          const prod = info.row.original
          return (
            <div className="text-right tabular-nums whitespace-nowrap space-y-0.5">
              <div className="text-[14px] font-semibold text-[var(--ink)]">
                {formatCOP(prod.publicPrice)}
              </div>
              <div className="text-[13px] font-medium text-[var(--accent)]">
                May. {formatCOP(prod.wholesalePrice)}
              </div>
            </div>
          )
        },
      }),

      columnHelper.display({
        id: 'actions',
        header: () => <span className="text-right block">Acciones</span>,
        cell: (info) => {
          const prod = info.row.original
          return (
            <div
              className="flex items-center justify-end gap-0.5"
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="min-h-[32px] min-w-[32px] h-8 w-8 text-[var(--ink-2)] hover:text-[var(--ink)]"
                onClick={() => onSelectProduct(prod)}
                title="Ver ficha completa"
                aria-label={`Ver ficha de ${prod.sku}`}
              >
                <Eye className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="min-h-[32px] min-w-[32px] h-8 w-8 text-[var(--ink-2)] hover:text-[var(--ink)]"
                onClick={() => onOpenKardex(prod)}
                title="Ver movimientos"
                aria-label={`Ver movimientos de ${prod.sku}`}
              >
                <History className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="min-h-[32px] min-w-[32px] h-8 w-8 text-[var(--ink-2)] hover:text-[var(--accent)]"
                onClick={() => onOpenAdjustment(prod)}
                title="Ajustar existencias"
                aria-label={`Ajustar existencias de ${prod.sku}`}
              >
                <Scale className="h-4 w-4" />
              </Button>
            </div>
          )
        },
      }),
    ],
    [isAdmin, onSelectProduct, onOpenAdjustment, onOpenKardex]
  )

  const table = useReactTable({
    data: filteredData,
    columns,
    state: {
      sorting,
      columnVisibility,
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageSize: 10,
      },
    },
  })

  const paginatedRows = table.getRowModel().rows

  return (
    <div className="space-y-3.5 min-w-0">
      {/* Barra de búsqueda, categoría y acciones */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 min-w-0">
        <div className="relative flex-1 min-w-0 flex items-center">
          <Search
            className="absolute left-3 h-4 w-4 text-[var(--ink-2)] pointer-events-none"
            aria-hidden="true"
          />
          <Input
            type="search"
            enterKeyHint="search"
            placeholder="Buscar SKU, repuesto o vehículo..."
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

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-none min-w-[165px]">
            <select
              aria-label="Filtrar por categoría"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full min-h-[44px] md:min-h-[40px] appearance-none rounded-[6px] border border-[var(--line)] bg-[var(--surface)] pl-3 pr-9 text-[16px] md:text-[14px] text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
            >
              <option value="ALL">Todas las categorías</option>
              {CATEGORY_ENTRIES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-2)]"
              aria-hidden="true"
            />
          </div>

          {selectedStatus !== 'ALL' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onStatusChange('ALL')}
              className="min-h-[44px] md:min-h-[40px] text-[var(--ink-2)] hover:text-[var(--ink)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Ver todos
            </Button>
          )}

          {isDesktopTable && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="min-h-[40px]">
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span>Columnas</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel className="text-[13px]">Columnas visibles</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {table
                  .getAllColumns()
                  .filter((col) => col.getCanHide())
                  .map((col) => (
                    <DropdownMenuCheckboxItem
                      key={col.id}
                      className="text-[14px]"
                      checked={col.getIsVisible()}
                      onCheckedChange={(val) => col.toggleVisibility(!!val)}
                    >
                      {COLUMN_LABELS[col.id] ?? col.id}
                    </DropdownMenuCheckboxItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="min-h-[44px] md:min-h-[40px]"
            title="Exportar catálogo filtrado a CSV"
          >
            <FileSpreadsheet className="h-4 w-4 text-[var(--ok)]" aria-hidden="true" />
            <span>CSV</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={onOpenCreate}
            className="min-h-[44px] md:min-h-[40px] flex-1 sm:flex-none"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nuevo repuesto</span>
          </Button>
        </div>
      </div>

      {/* Vista móvil (< 900 px): lista limpia de dos líneas (sección 7.3) */}
      {!isDesktopTable ? (
        <div className="space-y-3 min-w-0">
          {isLoading ? (
            <Card className="p-8 text-center text-[14px] text-[var(--ink-2)]">
              Cargando catálogo de repuestos...
            </Card>
          ) : paginatedRows.length === 0 ? (
            <Card className="border-dashed p-8 text-center space-y-2">
              <PackageX className="h-7 w-7 mx-auto text-[var(--ink-2)] opacity-60" aria-hidden="true" />
              <p className="text-[15px] font-medium text-[var(--ink)]">
                No hay repuestos con estos filtros
              </p>
              <p className="text-[14px] text-[var(--ink-2)]">
                Prueba con otro término o registra una nueva referencia.
              </p>
              <Button type="button" size="sm" variant="outline" onClick={onOpenCreate} className="mt-1">
                Registrar repuesto
              </Button>
            </Card>
          ) : (
            <Card className="overflow-hidden divide-y divide-[var(--line)]">
              {paginatedRows.map((row) => {
                const prod = row.original
                return (
                  <div
                    key={prod.id}
                    className="p-3.5 space-y-2.5 min-w-0"
                  >
                    {/* Línea 1: Nombre y estado */}
                    <button
                      type="button"
                      onClick={() => onSelectProduct(prod)}
                      className="w-full text-left flex items-start justify-between gap-2 min-w-0 cursor-pointer"
                    >
                      <span
                        className="text-[15px] font-semibold text-[var(--ink)] leading-snug line-clamp-2 break-words flex-1 min-w-0"
                        title={prod.technicalName}
                      >
                        {prod.technicalName}
                      </span>
                      <StockHealthBadge status={prod.healthStatus} currentStock={prod.currentStock} />
                    </button>

                    {/* Línea 2: SKU + ubicación a la izquierda, precio + acciones rápidas a la derecha */}
                    <div className="flex items-end justify-between gap-2 min-w-0">
                      <div className="min-w-0 space-y-1">
                        <p className="font-mono text-[13px] font-medium text-[var(--ink-2)] truncate">
                          {prod.sku} · {prod.location.rack}/{prod.location.bin}
                        </p>
                        <p className="text-[16px] font-semibold text-[var(--ink)] tabular-nums leading-tight">
                          {formatCOP(prod.publicPrice)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => onOpenKardex(prod)}
                          aria-label={`Ver movimientos de ${prod.sku}`}
                          title="Movimientos"
                          className="text-[var(--ink-2)] hover:text-[var(--ink)]"
                        >
                          <History className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => onOpenAdjustment(prod)}
                          aria-label={`Ajustar existencias de ${prod.sku}`}
                          title="Ajustar existencias"
                          className="text-[var(--accent)] border-[var(--accent)]/40 hover:bg-[var(--accent-soft)]"
                        >
                          <Scale className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => onSelectProduct(prod)}
                          aria-label={`Ver ficha de ${prod.sku}`}
                          title="Ver ficha"
                          className="text-[var(--ink-2)] hover:text-[var(--ink)]"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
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
            <table className="w-full caption-bottom text-[14px] tabular-nums">
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead key={header.id} className="px-2.5 xl:px-3">
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="h-40 text-center text-[14px] text-[var(--ink-2)]"
                    >
                      Cargando catálogo de repuestos...
                    </TableCell>
                  </TableRow>
                ) : paginatedRows.length ? (
                  paginatedRows.map((row) => (
                    <TableRow
                      key={row.id}
                      onClick={() => onSelectProduct(row.original)}
                      className="cursor-pointer"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id} className="px-2.5 xl:px-3">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={columns.length} className="h-44 text-center">
                      <div className="flex flex-col items-center justify-center space-y-2 text-[var(--ink-2)]">
                        <PackageX className="h-7 w-7 opacity-60" aria-hidden="true" />
                        <p className="text-[15px] font-medium text-[var(--ink)]">
                          No hay repuestos con estos filtros
                        </p>
                        <p className="text-[14px]">
                          Ajusta la búsqueda o registra una nueva referencia.
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={onOpenCreate}
                          className="mt-1"
                        >
                          Registrar repuesto
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </table>
          </div>

          {/* Paginación escritorio */}
          <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--line)] bg-[var(--bg)]/50 text-[13px] text-[var(--ink-2)] select-none">
            <span className="tabular-nums">
              Mostrando {paginatedRows.length} de {filteredData.length} repuestos
            </span>

            <div className="flex items-center gap-2.5">
              <span className="tabular-nums">
                Página {table.getState().pagination.pageIndex + 1} de {table.getPageCount() || 1}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="min-h-[34px] min-w-[34px] h-9 w-9"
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
                  className="min-h-[34px] min-w-[34px] h-9 w-9"
                  onClick={() => table.nextPage()}
                  disabled={!table.getCanNextPage()}
                  aria-label="Página siguiente"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}
