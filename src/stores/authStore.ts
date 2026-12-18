import { create } from 'zustand'

export type UserRole = 'ADMIN' | 'SELLER'

export interface UserSession {
  id: string
  name: string
  email: string
  role: UserRole
  avatarUrl?: string
  lastActiveAt: number
}

// Perfiles ficticios de demostración (sección 5.1)
export const MOCK_USERS: Record<UserRole, UserSession> = {
  ADMIN: {
    id: 'usr_admin_01',
    name: 'Admin de la demo',
    email: 'admin@example.com',
    role: 'ADMIN',
    lastActiveAt: Date.now(),
  },
  SELLER: {
    id: 'usr_seller_01',
    name: 'Vendedor de la demo',
    email: 'vendedor@example.com',
    role: 'SELLER',
    lastActiveAt: Date.now(),
  },
}

interface AuthState {
  user: UserSession | null
  isAuthenticated: boolean
  inactivityTimeoutMinutes: number
  switchRole: (role: UserRole) => void
  logout: () => void
  touchActivity: () => void
  hasPermission: (allowedRoles: UserRole[]) => boolean
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: MOCK_USERS.ADMIN,
  isAuthenticated: true,
  inactivityTimeoutMinutes: 30,

  switchRole: (role: UserRole) => {
    const newUser = { ...MOCK_USERS[role], lastActiveAt: Date.now() }
    set({ user: newUser, isAuthenticated: true })
  },

  logout: () => {
    set({ user: null, isAuthenticated: false })
  },

  touchActivity: () => {
    const currentUser = get().user
    if (currentUser) {
      set({ user: { ...currentUser, lastActiveAt: Date.now() } })
    }
  },

  hasPermission: (allowedRoles: UserRole[]) => {
    const user = get().user
    if (!user) return false
    return allowedRoles.includes(user.role)
  },
}))
