import { Link } from '@tanstack/react-router'
import {
  Search,
  Bell,
  Sun,
  Moon,
  RotateCcw,
  Keyboard,
  Layers,
} from 'lucide-react'
import { useUIStore } from '@/stores/uiStore'
import { useThemeStore } from '@/stores/themeStore'
import { useAuthStore, type UserRole } from '@/stores/authStore'
import { DEMO_COMPANY } from '@/domain'
import { useProducts } from '@/features/inventory/hooks/useProducts'
import { useReceivables } from '@/features/billing/hooks/useInvoices'
import { getDaysRemaining } from '@/shared/lib/dates'
import { Button } from '@/shared/components/ui/button'
import { cn } from '@/shared/lib/utils'

const ROLE_OPTIONS: ReadonlyArray<{ role: UserRole; shortLabel: string; title: string }> = [
  {
    role: 'ADMIN',
    shortLabel: 'Admin',
    title: 'Admin de la demo: acceso completo con costos y margen bruto',
  },
  {
    role: 'SELLER',
    shortLabel: 'Vendedor',
    title: 'Vendedor de la demo: ventas, cartera e inventario sin costos',
  },
]

export function Topbar() {
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen)
  const setNotificationsOpen = useUIStore((s) => s.setNotificationsOpen)
  const setResetDemoOpen = useUIStore((s) => s.setResetDemoOpen)
  const setShortcutsHelpOpen = useUIStore((s) => s.setShortcutsHelpOpen)

  const theme = useThemeStore((s) => s.theme)
  const toggleTheme = useThemeStore((s) => s.toggleTheme)

  const user = useAuthStore((s) => s.user)
  const switchRole = useAuthStore((s) => s.switchRole)

  const { data: products = [] } = useProducts()
  const { data: receivables = [] } = useReceivables()

  const alertCount =
    products.filter((p) => p.currentStock <= p.minStock).length +
    receivables.filter((r) => r.balance > 0 && getDaysRemaining(r.dueDate) <= 7).length

  const currentRole: UserRole = user?.role || 'ADMIN'

  return (
    <header
      className="min-h-[56px] min-[900px]:h-16 border-b border-[var(--line)] bg-[var(--surface)] px-4 min-[900px]:px-6 flex items-center justify-between gap-3 select-none sticky top-0 z-20"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      {/* Marca compacta en móvil (< 900 px) */}
      <Link to="/" className="flex min-[900px]:hidden items-center gap-2 min-w-0">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[var(--accent)] text-[var(--accent-fg)]">
          <Layers className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--ink)] truncate">
          {DEMO_COMPANY.name}
        </span>
      </Link>

      {/* Buscador global en escritorio (>= 900 px) */}
      <div className="hidden min-[900px]:flex items-center flex-1 max-w-md min-w-0">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="w-full min-h-[40px] flex items-center justify-between gap-2 px-3 rounded-[6px] border border-[var(--line)] bg-[var(--bg)] hover:bg-[var(--surface-2)] text-[14px] text-[var(--ink-2)] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search className="h-4 w-4 shrink-0 text-[var(--ink-2)]" aria-hidden="true" />
            <span className="truncate">Buscar repuesto, cliente o pantalla...</span>
          </span>
          <kbd className="inline-flex items-center rounded-[4px] bg-[var(--surface)] px-1.5 py-0.5 text-[13px] font-mono text-[var(--ink-2)] border border-[var(--line)] shrink-0">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Acciones compactas en móvil (< 900 px) */}
      <div className="flex min-[900px]:hidden items-center gap-1 shrink-0">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setCommandPaletteOpen(true)}
          className="text-[var(--ink-2)] hover:text-[var(--ink)]"
          title="Buscar"
          aria-label="Buscar repuesto, cliente o pantalla"
        >
          <Search className="h-5 w-5" />
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setNotificationsOpen(true)}
          className="relative text-[var(--ink-2)] hover:text-[var(--ink)]"
          title={
            alertCount > 0
              ? `Alertas de bodega y cartera (${alertCount} pendientes)`
              : 'Alertas de bodega y cartera'
          }
          aria-label={
            alertCount > 0
              ? `Alertas de bodega y cartera (${alertCount} pendientes)`
              : 'Alertas de bodega y cartera'
          }
        >
          <Bell className="h-5 w-5" />
          {alertCount > 0 && (
            <span
              className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-[var(--bad)] ring-2 ring-[var(--surface)]"
              aria-hidden="true"
            />
          )}
        </Button>
      </div>

      {/* Controles completos en escritorio (>= 900 px) */}
      <div className="hidden min-[900px]:flex items-center gap-2 shrink-0">
        <div
          role="group"
          aria-label="Cambiar rol activo en la demo"
          className="inline-flex items-center rounded-[6px] border border-[var(--line)] bg-[var(--bg)] p-0.5"
        >
          {ROLE_OPTIONS.map((opt) => {
            const active = currentRole === opt.role
            return (
              <button
                key={opt.role}
                type="button"
                aria-pressed={active}
                title={opt.title}
                onClick={() => switchRole(opt.role)}
                className={cn(
                  'h-8 px-3 rounded-[5px] text-[13px] font-medium transition-colors cursor-pointer',
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                )}
              >
                {opt.shortLabel}
              </button>
            )
          })}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setResetDemoOpen(true)}
          className="text-[var(--ink-2)] hover:text-[var(--ink)]"
          title="Reiniciar datos de la demo"
        >
          <RotateCcw className="h-4 w-4" />
          <span className="hidden lg:inline">Reiniciar demo</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setShortcutsHelpOpen(true)}
          className="text-[var(--ink-2)] hover:text-[var(--ink)]"
          title="Atajos de teclado (?)"
          aria-label="Atajos de teclado"
        >
          <Keyboard className="h-4 w-4" />
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setNotificationsOpen(true)}
          className="relative text-[var(--ink-2)] hover:text-[var(--ink)]"
          title={
            alertCount > 0
              ? `Alertas de bodega y cartera (${alertCount} pendientes)`
              : 'Alertas de bodega y cartera'
          }
          aria-label={
            alertCount > 0
              ? `Alertas de bodega y cartera (${alertCount} pendientes)`
              : 'Alertas de bodega y cartera'
          }
        >
          <Bell className="h-4 w-4" />
          {alertCount > 0 && (
            <span
              className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[var(--bad)] ring-2 ring-[var(--surface)]"
              aria-hidden="true"
            />
          )}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          className="text-[var(--ink-2)] hover:text-[var(--ink)]"
          title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>
    </header>
  )
}
