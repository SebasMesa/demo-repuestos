import { Link, useRouterState } from '@tanstack/react-router'
import {
  LayoutDashboard,
  Boxes,
  ShoppingCart,
  Receipt,
  Wallet,
  Users,
  ChevronLeft,
  ChevronRight,
  Layers,
} from 'lucide-react'
import { useUIStore } from '@/stores/uiStore'
import { useAuthStore, type UserRole } from '@/stores/authStore'
import { DEMO_COMPANY } from '@/domain'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/components/ui/button'

type AllowedRoutePath = '/' | '/inventario' | '/vender' | '/facturas' | '/cartera' | '/clientes'

interface NavItem {
  title: string
  to: AllowedRoutePath
  icon: React.ElementType
  roles: UserRole[]
}

interface NavSection {
  title: string
  items: NavItem[]
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Principal',
    items: [
      { title: 'Inicio', to: '/', icon: LayoutDashboard, roles: ['ADMIN', 'SELLER'] },
      { title: 'Inventario', to: '/inventario', icon: Boxes, roles: ['ADMIN', 'SELLER'] },
    ],
  },
  {
    title: 'Ventas y cartera',
    items: [
      { title: 'Vender', to: '/vender', icon: ShoppingCart, roles: ['ADMIN', 'SELLER'] },
      { title: 'Facturas', to: '/facturas', icon: Receipt, roles: ['ADMIN', 'SELLER'] },
      { title: 'Cartera', to: '/cartera', icon: Wallet, roles: ['ADMIN', 'SELLER'] },
    ],
  },
  {
    title: 'Directorio',
    items: [
      { title: 'Clientes', to: '/clientes', icon: Users, roles: ['ADMIN', 'SELLER'] },
    ],
  },
]

export function Sidebar() {
  const isCollapsed = useUIStore((state) => state.isSidebarCollapsed)
  const toggleSidebar = useUIStore((state) => state.toggleSidebar)
  const user = useAuthStore((state) => state.user)
  const routerState = useRouterState()
  const currentPath = routerState.location.pathname

  const currentRole: UserRole = user?.role || 'ADMIN'

  return (
    <aside
      className={cn(
        'hidden min-[900px]:flex relative flex-col shrink-0 border-r border-[var(--line)] bg-[var(--surface)] transition-[width] duration-150 select-none z-30',
        isCollapsed ? 'w-[68px]' : 'w-[264px]'
      )}
    >
      {/* Marca */}
      <div className="flex h-16 items-center justify-between gap-2 px-3.5 border-b border-[var(--line)]">
        {!isCollapsed ? (
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[var(--accent)] text-[var(--accent-fg)]">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="flex flex-col min-w-0 leading-tight">
              <span className="text-[14px] font-semibold tracking-[-0.015em] text-[var(--ink)] whitespace-nowrap">
                {DEMO_COMPANY.name}
              </span>
              <span className="text-[13px] text-[var(--ink-2)] whitespace-nowrap">
                {DEMO_COMPANY.subtitle}
              </span>
            </div>
          </Link>
        ) : (
          <Link
            to="/"
            className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-[var(--accent)] text-[var(--accent-fg)] mx-auto"
            title={DEMO_COMPANY.name}
            aria-label={DEMO_COMPANY.name}
          >
            <Layers className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}

        {!isCollapsed && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            className="min-h-[32px] min-w-[32px] h-8 w-8 text-[var(--ink-2)] hover:text-[var(--ink)] shrink-0"
            title="Colapsar menú"
            aria-label="Colapsar menú"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Navegación principal */}
      <nav aria-label="Navegación principal" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_SECTIONS.map((section) => {
          const allowedItems = section.items.filter((item) => item.roles.includes(currentRole))
          if (allowedItems.length === 0) return null

          return (
            <div key={section.title} className="space-y-1">
              {!isCollapsed && (
                <h2 className="px-2.5 pb-1 text-[13px] font-medium text-[var(--ink-2)]">
                  {section.title}
                </h2>
              )}

              <div className="space-y-0.5">
                {allowedItems.map((item) => {
                  const Icon = item.icon
                  const isActive =
                    item.to === '/'
                      ? currentPath === '/'
                      : currentPath === item.to || currentPath.startsWith(`${item.to}/`)

                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-2.5 rounded-[6px] px-2.5 min-h-[40px] text-[14px] transition-colors',
                        isActive
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                          : 'text-[var(--ink-2)] font-medium hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
                      )}
                      title={isCollapsed ? item.title : undefined}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {!isCollapsed && <span className="flex-1 truncate">{item.title}</span>}
                    </Link>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>

      {/* Botón expandir */}
      {isCollapsed && (
        <div className="p-3 border-t border-[var(--line)] flex justify-center">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            className="min-h-[38px] min-w-[38px] text-[var(--ink-2)] hover:text-[var(--ink)]"
            title="Expandir menú"
            aria-label="Expandir menú"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </aside>
  )
}
