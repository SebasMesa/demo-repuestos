import { Suspense, lazy, useEffect } from 'react'
import { Outlet } from '@tanstack/react-router'
import { DemoBanner } from './DemoBanner'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { BottomNavBar } from './BottomNavBar'
import { useUIStore } from '@/stores/uiStore'
import { useGuidedTourStore } from '@/stores/guidedTourStore'
import { demoStore } from '@/data/repositories'
import { toast } from 'sonner'

const CommandPalette = lazy(() =>
  import('@/shared/components/global/CommandPalette').then((m) => ({ default: m.CommandPalette }))
)
const NotificationsPanel = lazy(() =>
  import('@/shared/components/global/NotificationsPanel').then((m) => ({
    default: m.NotificationsPanel,
  }))
)
const ShortcutsHelpModal = lazy(() =>
  import('@/shared/components/global/ShortcutsHelpModal').then((m) => ({
    default: m.ShortcutsHelpModal,
  }))
)
const ResetDemoDialog = lazy(() =>
  import('@/shared/components/global/ResetDemoDialog').then((m) => ({
    default: m.ResetDemoDialog,
  }))
)
const GuidedTourPanel = lazy(() =>
  import('@/shared/components/global/GuidedTourPanel').then((m) => ({
    default: m.GuidedTourPanel,
  }))
)

export function Shell() {
  const isCommandPaletteOpen = useUIStore((s) => s.isCommandPaletteOpen)
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen)
  const isNotificationsOpen = useUIStore((s) => s.isNotificationsOpen)
  const isShortcutsHelpOpen = useUIStore((s) => s.isShortcutsHelpOpen)
  const setShortcutsHelpOpen = useUIStore((s) => s.setShortcutsHelpOpen)
  const isResetDemoOpen = useUIStore((s) => s.isResetDemoOpen)
  const isGuidedTourOpen = useGuidedTourStore((s) => s.isOpen)

  // Atajos globales: Ctrl/Cmd + K (buscador rápido) y ? (guía de atajos)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandPaletteOpen(!isCommandPaletteOpen)
        return
      }

      const target = e.target as HTMLElement | null
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        Boolean(target?.isContentEditable)

      if (e.key === '?' && !isInput && !isCommandPaletteOpen) {
        e.preventDefault()
        setShortcutsHelpOpen(true)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isCommandPaletteOpen, setCommandPaletteOpen, setShortcutsHelpOpen])

  // Aviso único si el almacenamiento local se regeneró por daño o no está disponible (sección 6)
  useEffect(() => {
    const notice = demoStore.getNotice()
    if (notice) {
      toast.info(notice)
      demoStore.clearNotice()
    }
  }, [])

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--bg)] text-[var(--ink)]">
      {/* Franja discreta y permanente en todas las pantallas (sección 7.4) */}
      <DemoBanner />

      <div className="flex flex-1 min-h-0 w-full overflow-hidden">
        {/* Barra lateral solo en >= 900 px (F3) */}
        <Sidebar />

        {/* Área principal */}
        <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
          <Topbar />

          <main
            className="flex-1 overflow-y-auto overscroll-y-contain px-4 pt-4 min-[900px]:px-8 min-[900px]:py-6"
            style={{
              paddingBottom: 'calc(76px + env(safe-area-inset-bottom, 0px))',
            }}
          >
            <div className="mx-auto w-full max-w-[1280px] min-w-0">
              <Outlet />
            </div>
          </main>
        </div>
      </div>

      {/* Barra inferior fija en < 900 px (sección 7.3) */}
      <BottomNavBar />

      {/* Modales, utilidades y guía interactiva con carga diferida bajo demanda */}
      <Suspense fallback={null}>
        {isCommandPaletteOpen && <CommandPalette />}
        {isNotificationsOpen && <NotificationsPanel />}
        {isShortcutsHelpOpen && <ShortcutsHelpModal />}
        {isResetDemoOpen && <ResetDemoDialog />}
        {isGuidedTourOpen && <GuidedTourPanel />}
      </Suspense>
    </div>
  )
}
