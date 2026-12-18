import { create } from 'zustand'

export type ThemeMode = 'light' | 'dark'

interface ThemeState {
  theme: ThemeMode
  setTheme: (theme: ThemeMode) => void
  toggleTheme: () => void
}

const STORAGE_KEY = 'demo-repuestos:theme'

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light'

  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') {
      return saved
    }
  } catch {
    // ignorar error de almacenamiento
  }

  return 'light'
}

function applyTheme(theme: ThemeMode) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (theme === 'dark') {
    root.classList.add('dark')
  } else {
    root.classList.remove('dark')
  }
  const themeColorMeta = document.querySelector('meta[name="theme-color"]')
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', theme === 'dark' ? '#171C1F' : '#FFFFFF')
  }
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // ignorar error de almacenamiento
  }
}

export const useThemeStore = create<ThemeState>((set, get) => {
  const initialTheme = getInitialTheme()
  applyTheme(initialTheme)

  return {
    theme: initialTheme,
    setTheme: (theme: ThemeMode) => {
      applyTheme(theme)
      set({ theme })
    },
    toggleTheme: () => {
      const nextTheme = get().theme === 'light' ? 'dark' : 'light'
      applyTheme(nextTheme)
      set({ theme: nextTheme })
    },
  }
})
