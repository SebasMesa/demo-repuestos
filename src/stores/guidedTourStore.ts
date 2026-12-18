import { create } from 'zustand'

const TOUR_STORAGE_KEY = 'demo-repuestos:tour:v1'

interface PersistedTourState {
  visitedInventoryAfterSale: boolean
  visitedReceivablesAfterSale: boolean
  hasAutoOpenedCompletion: boolean
}

function loadPersistedTour(): PersistedTourState {
  if (typeof window === 'undefined') {
    return {
      visitedInventoryAfterSale: false,
      visitedReceivablesAfterSale: false,
      hasAutoOpenedCompletion: false,
    }
  }

  try {
    const raw = window.localStorage.getItem(TOUR_STORAGE_KEY)
    if (!raw) {
      return {
        visitedInventoryAfterSale: false,
        visitedReceivablesAfterSale: false,
        hasAutoOpenedCompletion: false,
      }
    }
    const parsed = JSON.parse(raw) as Partial<PersistedTourState>
    return {
      visitedInventoryAfterSale: Boolean(parsed.visitedInventoryAfterSale),
      visitedReceivablesAfterSale: Boolean(parsed.visitedReceivablesAfterSale),
      hasAutoOpenedCompletion: Boolean(parsed.hasAutoOpenedCompletion),
    }
  } catch {
    return {
      visitedInventoryAfterSale: false,
      visitedReceivablesAfterSale: false,
      hasAutoOpenedCompletion: false,
    }
  }
}

function savePersistedTour(state: PersistedTourState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Modo privado o almacenamiento lleno: el estado sigue viviendo en memoria
  }
}

interface GuidedTourStoreState extends PersistedTourState {
  isOpen: boolean
  setOpen: (open: boolean) => void
  toggleOpen: () => void
  markVisitedInventory: () => void
  markVisitedReceivables: () => void
  markAutoOpenedCompletion: () => void
  resetTour: () => void
}

const initial = loadPersistedTour()

export const useGuidedTourStore = create<GuidedTourStoreState>((set, get) => ({
  isOpen: false,
  visitedInventoryAfterSale: initial.visitedInventoryAfterSale,
  visitedReceivablesAfterSale: initial.visitedReceivablesAfterSale,
  hasAutoOpenedCompletion: initial.hasAutoOpenedCompletion,

  setOpen: (open: boolean) => set({ isOpen: open }),
  toggleOpen: () => set((s) => ({ isOpen: !s.isOpen })),

  markVisitedInventory: () => {
    if (get().visitedInventoryAfterSale) return
    const next: PersistedTourState = {
      visitedInventoryAfterSale: true,
      visitedReceivablesAfterSale: get().visitedReceivablesAfterSale,
      hasAutoOpenedCompletion: get().hasAutoOpenedCompletion,
    }
    savePersistedTour(next)
    set(next)
  },

  markVisitedReceivables: () => {
    if (get().visitedReceivablesAfterSale) return
    const next: PersistedTourState = {
      visitedInventoryAfterSale: get().visitedInventoryAfterSale,
      visitedReceivablesAfterSale: true,
      hasAutoOpenedCompletion: get().hasAutoOpenedCompletion,
    }
    savePersistedTour(next)
    set(next)
  },

  markAutoOpenedCompletion: () => {
    if (get().hasAutoOpenedCompletion) return
    const next: PersistedTourState = {
      visitedInventoryAfterSale: get().visitedInventoryAfterSale,
      visitedReceivablesAfterSale: get().visitedReceivablesAfterSale,
      hasAutoOpenedCompletion: true,
    }
    savePersistedTour(next)
    set(next)
  },

  resetTour: () => {
    const clean: PersistedTourState = {
      visitedInventoryAfterSale: false,
      visitedReceivablesAfterSale: false,
      hasAutoOpenedCompletion: false,
    }
    savePersistedTour(clean)
    set({ ...clean, isOpen: false })
  },
}))
