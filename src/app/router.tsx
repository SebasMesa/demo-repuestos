import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
} from '@tanstack/react-router'
import { Shell } from '@/shared/components/layout/Shell'
import { NotFoundView, RoutePendingFallback } from '@/shared/components/layout/RouteFallbacks'
import { DashboardPage } from '@/features/dashboard/components/DashboardPage'
import type { InvoiceStatus } from '@/data/schema/invoice'
import type { StockHealthStatus } from '@/data/schema/product'

export type InventoryStatusFilter = 'ALL' | StockHealthStatus
export type ReceivablesFilter = 'ALL' | 'ON_TRACK' | 'DUE_SOON' | 'OVERDUE'
export type InvoiceStatusFilter = 'ALL' | InvoiceStatus

export interface InventorySearch {
  estado?: InventoryStatusFilter
  q?: string
}

export interface InvoicesSearch {
  estado?: InvoiceStatusFilter
  q?: string
}

export interface ReceivablesSearch {
  filtro?: ReceivablesFilter
  q?: string
}

export interface CustomersSearch {
  q?: string
}

const VALID_STOCK_STATES: ReadonlySet<string> = new Set([
  'ALL',
  'HEALTHY',
  'LOW',
  'OUT_OF_STOCK',
  'OVERSTOCK',
])

const VALID_RECEIVABLES_FILTERS: ReadonlySet<string> = new Set([
  'ALL',
  'ON_TRACK',
  'DUE_SOON',
  'OVERDUE',
])

const VALID_INVOICE_STATES: ReadonlySet<string> = new Set([
  'ALL',
  'PAID',
  'PARTIAL',
  'PENDING',
  'OVERDUE',
  'CANCELLED',
])

function readQueryString(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined
  const trimmed = val.trim()
  return trimmed.length > 0 ? trimmed.slice(0, 120) : undefined
}

const rootRoute = createRootRoute({
  component: Shell,
  notFoundComponent: NotFoundView,
})

export const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: DashboardPage,
})

export const inventoryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/inventario',
  validateSearch: (search: Record<string, unknown>): InventorySearch => {
    const rawState = typeof search.estado === 'string' ? search.estado : undefined
    return {
      estado:
        rawState && VALID_STOCK_STATES.has(rawState)
          ? (rawState as InventoryStatusFilter)
          : undefined,
      q: readQueryString(search.q),
    }
  },
  component: lazyRouteComponent(
    () => import('@/features/inventory/components/InventoryPage'),
    'InventoryPage'
  ),
})

export const sellRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/vender',
  component: lazyRouteComponent(
    () => import('@/features/billing/components/PosPage'),
    'PosPage'
  ),
})

export const invoicesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/facturas',
  validateSearch: (search: Record<string, unknown>): InvoicesSearch => {
    const rawState = typeof search.estado === 'string' ? search.estado : undefined
    return {
      estado:
        rawState && VALID_INVOICE_STATES.has(rawState)
          ? (rawState as InvoiceStatusFilter)
          : undefined,
      q: readQueryString(search.q),
    }
  },
  component: lazyRouteComponent(
    () => import('@/features/billing/components/InvoicesPage'),
    'InvoicesPage'
  ),
})

export const receivablesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/cartera',
  validateSearch: (search: Record<string, unknown>): ReceivablesSearch => {
    const rawFilter = typeof search.filtro === 'string' ? search.filtro : undefined
    return {
      filtro:
        rawFilter && VALID_RECEIVABLES_FILTERS.has(rawFilter)
          ? (rawFilter as ReceivablesFilter)
          : undefined,
      q: readQueryString(search.q),
    }
  },
  component: lazyRouteComponent(
    () => import('@/features/receivables/components/ReceivablesPage'),
    'ReceivablesPage'
  ),
})

export const customersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/clientes',
  validateSearch: (search: Record<string, unknown>): CustomersSearch => ({
    q: readQueryString(search.q),
  }),
  component: lazyRouteComponent(
    () => import('@/features/customers/components/CustomersPage'),
    'CustomersPage'
  ),
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  inventoryRoute,
  sellRoute,
  invoicesRoute,
  receivablesRoute,
  customersRoute,
])

const hashHistory = createHashHistory()

export const router = createRouter({
  routeTree,
  history: hashHistory,
  defaultPreload: 'intent',
  defaultPendingComponent: RoutePendingFallback,
  defaultNotFoundComponent: NotFoundView,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
