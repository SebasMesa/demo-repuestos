import { Link } from '@tanstack/react-router'

export function NotFoundView() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
      <div className="space-y-1">
        <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
          Ruta no disponible
        </p>
        <h1 className="text-xl font-bold text-foreground">
          Esta pantalla no forma parte de la demo
        </h1>
        <p className="text-sm text-muted-foreground max-w-md">
          La demostración incluye Inicio, Inventario, Vender, Facturas, Cartera y Clientes.
        </p>
      </div>
      <Link
        to="/"
        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 transition-opacity"
      >
        Volver al inicio
      </Link>
    </div>
  )
}

export function RoutePendingFallback() {
  return (
    <div className="py-12 text-center text-xs text-muted-foreground">
      Cargando pantalla...
    </div>
  )
}
