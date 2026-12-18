import { Command } from 'cmdk'
import { useNavigate } from '@tanstack/react-router'
import { useUIStore } from '@/stores/uiStore'
import { useProducts } from '@/features/inventory/hooks/useProducts'
import { useCustomers } from '@/features/customers/hooks/useCustomers'
import { formatCOP } from '@/shared/lib/currency'
import { CUSTOMER_SEGMENT_LABELS, DEMO_COMPANY } from '@/domain'
import {
  Search,
  LayoutDashboard,
  Boxes,
  ShoppingCart,
  Receipt,
  Clock,
  Users,
  Keyboard,
  RotateCcw,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/shared/components/ui/dialog'
import { Badge } from '@/shared/components/ui/badge'

type AllowedRoute = '/' | '/inventario' | '/vender' | '/facturas' | '/cartera' | '/clientes'

const ALLOWED_ROUTES: ReadonlyArray<{
  label: string
  path: AllowedRoute
  icon: React.ElementType
}> = [
  { label: 'Inicio', path: '/', icon: LayoutDashboard },
  { label: 'Inventario', path: '/inventario', icon: Boxes },
  { label: 'Vender', path: '/vender', icon: ShoppingCart },
  { label: 'Facturas', path: '/facturas', icon: Receipt },
  { label: 'Cartera', path: '/cartera', icon: Clock },
  { label: 'Clientes', path: '/clientes', icon: Users },
]

export function CommandPalette() {
  const isOpen = useUIStore((s) => s.isCommandPaletteOpen)
  const setIsOpen = useUIStore((s) => s.setCommandPaletteOpen)
  const setShortcutsHelpOpen = useUIStore((s) => s.setShortcutsHelpOpen)
  const setResetDemoOpen = useUIStore((s) => s.setResetDemoOpen)

  const navigate = useNavigate()
  const { data: products = [] } = useProducts()
  const { data: customers = [] } = useCustomers()

  const handleSelect = (callback: () => void) => {
    setIsOpen(false)
    callback()
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="overflow-hidden p-0 max-w-2xl border-[var(--line)] bg-[var(--surface)]">
        <DialogTitle className="sr-only">Buscador rápido de la demo</DialogTitle>
        <DialogDescription className="sr-only">
          Busca pantallas, repuestos por SKU o nombre, y clientes registrados.
        </DialogDescription>

        <Command className="flex flex-col w-full h-full bg-[var(--surface)] overflow-hidden">
          {/* Barra de búsqueda */}
          <div className="flex items-center border-b border-[var(--line)] px-3.5 py-2.5 bg-[var(--bg)]/50 pr-12">
            <Search className="h-4 w-4 shrink-0 text-[var(--ink-2)] mr-2.5" aria-hidden="true" />
            <Command.Input
              placeholder="Busca repuestos (SKU, OEM), clientes o pantallas..."
              className="flex min-h-[38px] w-full bg-transparent text-[15px] text-[var(--ink)] placeholder:text-[var(--ink-2)] outline-none"
            />
            <kbd className="hidden sm:inline-flex items-center rounded-[4px] bg-[var(--surface)] px-1.5 py-0.5 text-[13px] font-mono text-[var(--ink-2)] border border-[var(--line)]">
              ESC
            </kbd>
          </div>

          {/* Lista de resultados */}
          <Command.List className="max-h-96 overflow-y-auto overscroll-contain p-2 text-[14px] divide-y divide-[var(--line)]/60 focus:outline-none">
            <Command.Empty className="p-8 text-center text-[14px] text-[var(--ink-2)]">
              <Boxes className="h-7 w-7 mx-auto mb-2 opacity-50" aria-hidden="true" />
              No se encontraron coincidencias para la búsqueda.
            </Command.Empty>

            {/* Acciones frecuentes */}
            <Command.Group
              heading="Acciones rápidas"
              className="py-2 text-[13px] font-medium text-[var(--ink-2)] px-2"
            >
              <Command.Item
                onSelect={() => handleSelect(() => void navigate({ to: '/vender' }))}
                className="flex items-center justify-between px-3 py-2.5 rounded-[6px] hover:bg-[var(--accent-soft)] cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <ShoppingCart className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                  <span className="font-medium text-[var(--ink)]">Nueva venta</span>
                </div>
                <Badge variant="outline" className="font-mono">
                  #/vender
                </Badge>
              </Command.Item>

              <Command.Item
                onSelect={() => handleSelect(() => setShortcutsHelpOpen(true))}
                className="flex items-center justify-between px-3 py-2.5 rounded-[6px] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Keyboard className="h-4 w-4 text-[var(--ink-2)]" aria-hidden="true" />
                  <span className="font-medium text-[var(--ink)]">Ver atajos de teclado</span>
                </div>
                <Badge variant="outline" className="font-mono">
                  ?
                </Badge>
              </Command.Item>

              <Command.Item
                onSelect={() => handleSelect(() => setResetDemoOpen(true))}
                className="flex items-center justify-between px-3 py-2.5 rounded-[6px] hover:bg-[var(--bad-bg)] cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <RotateCcw className="h-4 w-4 text-[var(--bad)]" aria-hidden="true" />
                  <span className="font-medium text-[var(--ink)]">Reiniciar datos de la demo</span>
                </div>
              </Command.Item>
            </Command.Group>

            {/* Pantallas de la demo */}
            <Command.Group
              heading="Pantallas"
              className="py-2 text-[13px] font-medium text-[var(--ink-2)] px-2"
            >
              {ALLOWED_ROUTES.map((m) => {
                const Icon = m.icon
                return (
                  <Command.Item
                    key={m.path}
                    onSelect={() => handleSelect(() => void navigate({ to: m.path }))}
                    className="flex items-center justify-between px-3 py-2 rounded-[6px] hover:bg-[var(--surface-2)] cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-[var(--ink-2)]" aria-hidden="true" />
                      <span className="text-[var(--ink)]">{m.label}</span>
                    </div>
                    <span className="text-[13px] font-mono text-[var(--ink-2)]">#{m.path}</span>
                  </Command.Item>
                )
              })}
            </Command.Group>

            {/* Búsqueda de repuestos */}
            <Command.Group
              heading="Repuestos (primeros 12)"
              className="py-2 text-[13px] font-medium text-[var(--ink-2)] px-2"
            >
              {products.slice(0, 12).map((p) => (
                <Command.Item
                  key={p.id}
                  value={`${p.sku} ${p.oemCode || ''} ${p.technicalName} ${p.brand}`}
                  onSelect={() =>
                    handleSelect(() =>
                      void navigate({ to: '/inventario', search: { q: p.sku } })
                    )
                  }
                  className="flex items-center justify-between px-3 py-2.5 rounded-[6px] hover:bg-[var(--surface-2)] cursor-pointer"
                >
                  <div className="space-y-0.5 min-w-0 pr-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-medium text-[13px] text-[var(--accent)]">
                        {p.sku}
                      </span>
                      {p.oemCode && (
                        <span className="font-mono text-[13px] text-[var(--ink-2)]">
                          OEM: {p.oemCode}
                        </span>
                      )}
                    </div>
                    <p className="text-[14px] text-[var(--ink)] font-medium truncate max-w-sm">
                      {p.technicalName}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="font-semibold text-[var(--ink)] text-[14px]">
                      {formatCOP(p.publicPrice)}
                    </p>
                    <p className="text-[13px] text-[var(--ink-2)]">
                      Stock: <strong className="text-[var(--ink)]">{p.currentStock}</strong>
                    </p>
                  </div>
                </Command.Item>
              ))}
            </Command.Group>

            {/* Búsqueda de clientes */}
            <Command.Group
              heading="Clientes (primeros 8)"
              className="py-2 text-[13px] font-medium text-[var(--ink-2)] px-2"
            >
              {customers.slice(0, 8).map((c) => (
                <Command.Item
                  key={c.id}
                  value={`${c.name} ${c.docNumber} ${c.phone}`}
                  onSelect={() =>
                    handleSelect(() =>
                      void navigate({ to: '/clientes', search: { q: c.name } })
                    )
                  }
                  className="flex items-center justify-between px-3 py-2.5 rounded-[6px] hover:bg-[var(--surface-2)] cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-[14px] text-[var(--ink)] truncate">
                        {c.name}
                      </span>
                      <Badge variant="outline" className="shrink-0">
                        {CUSTOMER_SEGMENT_LABELS[c.segment]}
                      </Badge>
                    </div>
                    <p className="text-[13px] text-[var(--ink-2)]">
                      <span className="font-mono">{c.docNumber}</span> · {c.phone}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span className="text-[13px] text-[var(--ink-2)] block">Saldo</span>
                    <p className="font-semibold text-[14px] text-[var(--ink)]">
                      {formatCOP(c.usedCredit)}
                    </p>
                  </div>
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>

          {/* Pie de atajos */}
          <div className="flex items-center justify-between px-4 py-2.5 border-t border-[var(--line)] bg-[var(--bg)]/50 text-[13px] text-[var(--ink-2)]">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <kbd className="rounded-[4px] bg-[var(--surface)] px-1.5 border border-[var(--line)]">↑</kbd>
                <kbd className="rounded-[4px] bg-[var(--surface)] px-1.5 border border-[var(--line)]">↓</kbd> Navegar
              </span>
              <span className="flex items-center gap-1">
                <kbd className="rounded-[4px] bg-[var(--surface)] px-1.5 border border-[var(--line)]">↵</kbd> Abrir
              </span>
            </div>
            <span className="font-medium">{DEMO_COMPANY.name}</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
