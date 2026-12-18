import { useState, useEffect } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  LayoutDashboard,
  Boxes,
  ShoppingCart,
  Wallet,
  MoreHorizontal,
  Receipt,
  Users,
  Sun,
  Moon,
  RotateCcw,
  Bell,
  X,
} from 'lucide-react'
import { useThemeStore } from '@/stores/themeStore'
import { useAuthStore, type UserRole } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { cn } from '@/shared/lib/utils'

type PrimaryMobileTab = {
  label: string
  to: '/' | '/inventario' | '/vender' | '/cartera'
  icon: React.ElementType
}

const PRIMARY_TABS: ReadonlyArray<PrimaryMobileTab> = [
  { label: 'Inicio', to: '/', icon: LayoutDashboard },
  { label: 'Inventario', to: '/inventario', icon: Boxes },
  { label: 'Vender', to: '/vender', icon: ShoppingCart },
  { label: 'Cartera', to: '/cartera', icon: Wallet },
]

export function BottomNavBar() {
  const [moreOpen, setMoreOpen] = useState(false)
  const routerState = useRouterState()
  const currentPath = routerState.location.pathname

  const theme = useThemeStore((s) => s.theme)
  const setTheme = useThemeStore((s) => s.setTheme)
  const user = useAuthStore((s) => s.user)
  const switchRole = useAuthStore((s) => s.switchRole)
  const setResetDemoOpen = useUIStore((s) => s.setResetDemoOpen)
  const setNotificationsOpen = useUIStore((s) => s.setNotificationsOpen)

  const currentRole: UserRole = user?.role || 'ADMIN'
  const isMoreRouteActive = currentPath === '/facturas' || currentPath === '/clientes'

  useEffect(() => {
    if (!moreOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [moreOpen])

  return (
    <>
      <nav
        aria-label="Navegación móvil"
        className="min-[900px]:hidden fixed inset-x-0 bottom-0 z-30 border-t border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur-sm"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="grid grid-cols-5">
          {PRIMARY_TABS.map((tab) => {
            const Icon = tab.icon
            const active =
              tab.to === '/'
                ? currentPath === '/'
                : currentPath === tab.to || currentPath.startsWith(`${tab.to}/`)

            return (
              <Link
                key={tab.to}
                to={tab.to}
                onClick={() => setMoreOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex flex-col items-center justify-center gap-1 min-h-[58px] px-0.5 transition-colors',
                  active ? 'text-[var(--accent)] font-semibold' : 'text-[var(--ink-2)] font-medium'
                )}
              >
                {active && (
                  <span
                    className="absolute top-0 inset-x-3 h-[2px] rounded-full bg-[var(--accent)]"
                    aria-hidden="true"
                  />
                )}
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="text-[13px] leading-none tracking-[-0.02em] truncate max-w-full">
                  {tab.label}
                </span>
              </Link>
            )
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((prev) => !prev)}
            aria-expanded={moreOpen}
            aria-controls="mobile-more-sheet"
            className={cn(
              'relative flex flex-col items-center justify-center gap-1 min-h-[58px] px-0.5 transition-colors cursor-pointer',
              moreOpen || isMoreRouteActive
                ? 'text-[var(--accent)] font-semibold'
                : 'text-[var(--ink-2)] font-medium'
            )}
          >
            {(moreOpen || isMoreRouteActive) && (
              <span
                className="absolute top-0 inset-x-3 h-[2px] rounded-full bg-[var(--accent)]"
                aria-hidden="true"
              />
            )}
            <MoreHorizontal className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="text-[13px] leading-none tracking-[-0.02em]">Más</span>
          </button>
        </div>
      </nav>

      {/* Hoja inferior "Más": Facturas, Clientes, cambio de rol, tema y reiniciar (sección 7.3) */}
      {moreOpen && (
        <div
          className="min-[900px]:hidden fixed inset-0 z-40 flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Más opciones"
          id="mobile-more-sheet"
        >
          <div
            aria-hidden="true"
            onClick={() => setMoreOpen(false)}
            className="mobile-sheet-backdrop fixed inset-0 bg-black/45"
          />

          <div
            className="mobile-sheet-panel relative z-10 w-full rounded-t-[12px] border-t border-[var(--line)] bg-[var(--surface)] px-4 pt-3 text-[var(--ink)] max-h-[85dvh] overflow-y-auto"
            style={{ paddingBottom: 'calc(20px + env(safe-area-inset-bottom, 0px))' }}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--line)]" aria-hidden="true" />

            <div className="flex items-center justify-between pb-3 border-b border-[var(--line)]">
              <h2 className="text-[16px] font-semibold text-[var(--ink)]">Más opciones</h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Cerrar"
                className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] text-[var(--ink-2)] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Pantallas secundarias: Facturas y Clientes */}
            <div className="py-3 space-y-1.5 border-b border-[var(--line)]">
              <Link
                to="/facturas"
                onClick={() => setMoreOpen(false)}
                className={cn(
                  'flex items-center gap-3 min-h-[48px] px-3 rounded-[6px] text-[15px] font-medium transition-colors',
                  currentPath === '/facturas'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'text-[var(--ink)] hover:bg-[var(--surface-2)]'
                )}
              >
                <Receipt className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Facturas</span>
              </Link>

              <Link
                to="/clientes"
                onClick={() => setMoreOpen(false)}
                className={cn(
                  'flex items-center gap-3 min-h-[48px] px-3 rounded-[6px] text-[15px] font-medium transition-colors',
                  currentPath === '/clientes'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'text-[var(--ink)] hover:bg-[var(--surface-2)]'
                )}
              >
                <Users className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Clientes</span>
              </Link>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false)
                  setNotificationsOpen(true)
                }}
                className="w-full flex items-center gap-3 min-h-[48px] px-3 rounded-[6px] text-[15px] font-medium text-[var(--ink)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
              >
                <Bell className="h-5 w-5 shrink-0 text-[var(--ink-2)]" aria-hidden="true" />
                <span>Alertas de bodega y cartera</span>
              </button>
            </div>

            {/* Cambio de rol */}
            <div className="py-3 space-y-2 border-b border-[var(--line)]">
              <p className="text-[13px] font-medium text-[var(--ink-2)]">Rol activo</p>
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Cambiar rol activo">
                {(
                  [
                    { role: 'ADMIN', label: 'Admin' },
                    { role: 'SELLER', label: 'Vendedor' },
                  ] as const
                ).map((item) => {
                  const active = currentRole === item.role
                  return (
                    <button
                      key={item.role}
                      type="button"
                      aria-pressed={active}
                      onClick={() => switchRole(item.role)}
                      className={cn(
                        'min-h-[44px] rounded-[6px] border text-[14px] font-medium transition-colors cursor-pointer',
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                          : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--line)]'
                      )}
                    >
                      {item.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Cambio de tema */}
            <div className="py-3 space-y-2 border-b border-[var(--line)]">
              <p className="text-[13px] font-medium text-[var(--ink-2)]">Apariencia</p>
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Cambiar tema">
                <button
                  type="button"
                  aria-pressed={theme === 'light'}
                  onClick={() => setTheme('light')}
                  className={cn(
                    'min-h-[44px] rounded-[6px] border text-[14px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer',
                    theme === 'light'
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                      : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--line)]'
                  )}
                >
                  <Sun className="h-4 w-4" aria-hidden="true" />
                  Claro
                </button>
                <button
                  type="button"
                  aria-pressed={theme === 'dark'}
                  onClick={() => setTheme('dark')}
                  className={cn(
                    'min-h-[44px] rounded-[6px] border text-[14px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer',
                    theme === 'dark'
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                      : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--line)]'
                  )}
                >
                  <Moon className="h-4 w-4" aria-hidden="true" />
                  Oscuro
                </button>
              </div>
            </div>

            {/* Reiniciar demo */}
            <div className="pt-3">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false)
                  setResetDemoOpen(true)
                }}
                className="w-full min-h-[46px] rounded-[6px] border border-[var(--bad)]/35 bg-[var(--bad-bg)] text-[var(--bad)] text-[14px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Reiniciar datos de la demo
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
