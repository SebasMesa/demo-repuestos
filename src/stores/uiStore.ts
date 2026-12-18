import { create } from 'zustand'

interface UIState {
  isSidebarCollapsed: boolean
  toggleSidebar: () => void
  setSidebarCollapsed: (collapsed: boolean) => void

  isCommandPaletteOpen: boolean
  setCommandPaletteOpen: (open: boolean) => void

  isNotificationsOpen: boolean
  setNotificationsOpen: (open: boolean) => void

  isShortcutsHelpOpen: boolean
  setShortcutsHelpOpen: (open: boolean) => void

  isResetDemoOpen: boolean
  setResetDemoOpen: (open: boolean) => void

  isOnboardingOpen: boolean
  setOnboardingOpen: (open: boolean) => void
}

export const useUIStore = create<UIState>((set) => ({
  isSidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ isSidebarCollapsed: !s.isSidebarCollapsed })),
  setSidebarCollapsed: (collapsed: boolean) => set({ isSidebarCollapsed: collapsed }),

  isCommandPaletteOpen: false,
  setCommandPaletteOpen: (open: boolean) => set({ isCommandPaletteOpen: open }),

  isNotificationsOpen: false,
  setNotificationsOpen: (open: boolean) => set({ isNotificationsOpen: open }),

  isShortcutsHelpOpen: false,
  setShortcutsHelpOpen: (open: boolean) => set({ isShortcutsHelpOpen: open }),

  isResetDemoOpen: false,
  setResetDemoOpen: (open: boolean) => set({ isResetDemoOpen: open }),

  isOnboardingOpen: false,
  setOnboardingOpen: (open: boolean) => set({ isOnboardingOpen: open }),
}))
