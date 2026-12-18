import { useAuthStore, type UserRole } from '@/stores/authStore'

interface RequireRoleProps {
  roles: UserRole[]
  fallback?: React.ReactNode
  children: React.ReactNode
}

/**
 * Componente Guard que renderiza sus hijos únicamente si el usuario autenticado
 * tiene uno de los roles permitidos.
 */
export function RequireRole({
  roles,
  fallback = null,
  children,
}: RequireRoleProps) {
  const hasPermission = useAuthStore((state) => state.hasPermission(roles))

  if (!hasPermission) {
    return <>{fallback}</>
  }

  return <>{children}</>
}
