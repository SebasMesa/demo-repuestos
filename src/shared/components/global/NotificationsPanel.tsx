import { useState, useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useUIStore } from '@/stores/uiStore'
import { useProducts } from '@/features/inventory/hooks/useProducts'
import { useReceivables } from '@/features/billing/hooks/useInvoices'
import { formatCOP } from '@/shared/lib/currency'
import { getDaysRemaining } from '@/shared/lib/dates'
import {
  Bell,
  AlertTriangle,
  Clock,
  CheckCheck,
  ArrowRight,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { toast } from 'sonner'
import { cn } from '@/shared/lib/utils'

type NotificationFilter = 'ALL' | 'STOCK' | 'CREDIT'

type NotificationItem =
  | {
      id: string
      type: 'STOCK'
      title: string
      description: string
      time: string
      severity: 'high' | 'medium'
      destination: { to: '/inventario'; search: { estado: 'OUT_OF_STOCK' | 'LOW' } }
    }
  | {
      id: string
      type: 'CREDIT'
      title: string
      description: string
      time: string
      severity: 'high' | 'medium'
      destination: { to: '/cartera'; search: { filtro: 'OVERDUE' | 'DUE_SOON' } }
    }

const FILTER_OPTIONS: ReadonlyArray<{ key: NotificationFilter; label: string }> = [
  { key: 'ALL', label: 'Todas' },
  { key: 'STOCK', label: 'Inventario crítico' },
  { key: 'CREDIT', label: 'Cartera' },
]

export function NotificationsPanel() {
  const isOpen = useUIStore((s) => s.isNotificationsOpen)
  const setIsOpen = useUIStore((s) => s.setNotificationsOpen)
  const navigate = useNavigate()

  const [activeFilter, setActiveFilter] = useState<NotificationFilter>('ALL')
  const [readIds, setReadIds] = useState<Set<string>>(new Set())

  const { data: products = [] } = useProducts()
  const { data: receivables = [] } = useReceivables()

  const notifications = useMemo<NotificationItem[]>(() => {
    const list: NotificationItem[] = []

    // 1. Inventario agotado o en nivel bajo
    const criticalStock = products
      .filter((p) => p.currentStock <= p.minStock)
      .sort((a, b) => a.currentStock - b.currentStock)

    criticalStock.slice(0, 6).forEach((p) => {
      const isOut = p.currentStock <= 0
      list.push({
        id: `notif_stock_${p.id}`,
        type: 'STOCK',
        title: isOut ? `Agotado: ${p.sku}` : `Existencia baja: ${p.sku}`,
        description: `${p.technicalName} tiene ${p.currentStock} unidades (mínimo: ${p.minStock}).`,
        time: isOut ? 'Agotado' : 'Bajo',
        severity: isOut ? 'high' : 'medium',
        destination: {
          to: '/inventario',
          search: { estado: isOut ? 'OUT_OF_STOCK' : 'LOW' },
        },
      })
    })

    // 2. Cartera vencida
    const overdue = receivables.filter((r) => r.balance > 0 && getDaysRemaining(r.dueDate) < 0)
    overdue.slice(0, 5).forEach((r) => {
      const overdueDays = Math.abs(getDaysRemaining(r.dueDate))
      list.push({
        id: `notif_overdue_${r.id}`,
        type: 'CREDIT',
        title: `Cartera vencida: ${r.number}`,
        description: `${r.customerName} debe ${formatCOP(r.balance)} (${overdueDays} días de mora).`,
        time: `${overdueDays} d mora`,
        severity: 'high',
        destination: {
          to: '/cartera',
          search: { filtro: 'OVERDUE' },
        },
      })
    })

    // 3. Cartera por vencer esta semana
    const dueSoon = receivables.filter((r) => {
      const days = getDaysRemaining(r.dueDate)
      return r.balance > 0 && days >= 0 && days <= 7
    })
    dueSoon.slice(0, 3).forEach((r) => {
      const daysLeft = getDaysRemaining(r.dueDate)
      list.push({
        id: `notif_due_${r.id}`,
        type: 'CREDIT',
        title: `Por vencer: ${r.number}`,
        description: `${r.customerName} · saldo ${formatCOP(r.balance)}.`,
        time: daysLeft === 0 ? 'Vence hoy' : `En ${daysLeft} d`,
        severity: 'medium',
        destination: {
          to: '/cartera',
          search: { filtro: 'DUE_SOON' },
        },
      })
    })

    return list
  }, [products, receivables])

  const filteredNotifications = useMemo(() => {
    if (activeFilter === 'ALL') return notifications
    return notifications.filter((n) => n.type === activeFilter)
  }, [notifications, activeFilter])

  const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length

  const handleMarkAllRead = () => {
    setReadIds(new Set(notifications.map((n) => n.id)))
    toast.success('Alertas marcadas como leídas')
  }

  const handleNotificationClick = (item: NotificationItem) => {
    setReadIds((prev) => new Set([...prev, item.id]))
    setIsOpen(false)
    if (item.destination.to === '/inventario') {
      void navigate({ to: '/inventario', search: item.destination.search })
    } else {
      void navigate({ to: '/cartera', search: item.destination.search })
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="max-w-lg p-0 overflow-hidden border-[var(--line)] bg-[var(--surface)]">
        <DialogHeader className="p-4 border-b border-[var(--line)] bg-[var(--bg)]/50 flex flex-row items-center justify-between pr-14">
          <div className="space-y-0.5">
            <DialogTitle className="flex items-center gap-2 text-[16px]">
              <Bell className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Alertas de bodega y cartera
            </DialogTitle>
            <DialogDescription>
              {unreadCount > 0 ? `${unreadCount} alertas pendientes` : 'Todo revisado'}
            </DialogDescription>
          </div>
          {unreadCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleMarkAllRead}
              className="text-[13px] text-[var(--ink-2)] hover:text-[var(--ink)] shrink-0"
            >
              <CheckCheck className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Marcar leídas
            </Button>
          )}
        </DialogHeader>

        {/* Filtros */}
        <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-[var(--line)] bg-[var(--bg)]/30 overflow-x-auto no-scrollbar">
          {FILTER_OPTIONS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setActiveFilter(f.key)}
              className={cn(
                'min-h-[36px] px-3 rounded-[6px] text-[13px] font-medium whitespace-nowrap cursor-pointer border',
                activeFilter === f.key
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]'
                  : 'bg-[var(--surface)] text-[var(--ink-2)] border-[var(--line)] hover:bg-[var(--surface-2)]'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Lista de alertas */}
        <div className="max-h-96 overflow-y-auto overscroll-contain divide-y divide-[var(--line)] p-2">
          {filteredNotifications.length === 0 ? (
            <div className="p-8 text-center text-[14px] text-[var(--ink-2)]">
              <CheckCheck className="h-7 w-7 mx-auto mb-2 text-[var(--ok)]" aria-hidden="true" />
              No hay alertas pendientes en esta categoría.
            </div>
          ) : (
            filteredNotifications.map((n) => {
              const isRead = readIds.has(n.id)
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleNotificationClick(n)}
                  className={cn(
                    'w-full text-left p-3 rounded-[6px] flex items-start gap-3 cursor-pointer group hover:bg-[var(--surface-2)]/70',
                    !isRead ? 'bg-[var(--accent-soft)]/35' : 'opacity-70'
                  )}
                >
                  <div
                    className={cn(
                      'h-8 w-8 rounded-[6px] shrink-0 flex items-center justify-center mt-0.5',
                      n.type === 'STOCK' && 'bg-[var(--warn-bg)] text-[var(--warn)]',
                      n.type === 'CREDIT' && 'bg-[var(--bad-bg)] text-[var(--bad)]'
                    )}
                  >
                    {n.type === 'STOCK' ? (
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Clock className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>

                  <div className="flex-1 space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[14px] text-[var(--ink)] group-hover:text-[var(--accent)] truncate">
                        {n.title}
                      </span>
                      <span className="text-[13px] text-[var(--ink-2)] tabular-nums shrink-0">
                        {n.time}
                      </span>
                    </div>
                    <p className="text-[13px] text-[var(--ink-2)] leading-snug">{n.description}</p>
                  </div>

                  <ArrowRight
                    className="h-4 w-4 text-[var(--ink-2)] group-hover:text-[var(--accent)] shrink-0 mt-1"
                    aria-hidden="true"
                  />
                </button>
              )
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
