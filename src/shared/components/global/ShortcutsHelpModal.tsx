import { useUIStore } from '@/stores/uiStore'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/components/ui/dialog'
import { Keyboard, ShoppingCart, Search } from 'lucide-react'

export function ShortcutsHelpModal() {
  const isOpen = useUIStore((s) => s.isShortcutsHelpOpen)
  const setIsOpen = useUIStore((s) => s.setShortcutsHelpOpen)

  const shortcutSections = [
    {
      title: 'En Vender',
      icon: ShoppingCart,
      shortcuts: [
        { key: 'F2', desc: 'Abrir el cobro de la cuenta actual' },
        { key: 'F8', desc: 'Limpiar la cuenta actual' },
        { key: 'F9', desc: 'Poner la venta en espera' },
        { key: 'Enter', desc: 'Agregar el repuesto buscado por SKU o coincidencia única' },
      ],
    },
    {
      title: 'Navegación general',
      icon: Search,
      shortcuts: [
        { key: 'Ctrl + K', desc: 'Abrir el buscador rápido de pantallas, repuestos y clientes' },
        { key: '?', desc: 'Abrir esta guía de atajos' },
        { key: 'Esc', desc: 'Cerrar el cuadro o panel abierto' },
        { key: 'Tab', desc: 'Mover el foco entre controles del formulario' },
      ],
    },
  ]

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="max-w-xl border-border bg-card shadow-2xl p-6">
        <DialogHeader className="pb-4 border-b border-border/80">
          <DialogTitle className="text-base font-bold flex items-center gap-2 text-foreground">
            <Keyboard className="h-5 w-5 text-primary" />
            Atajos de teclado
          </DialogTitle>
          <DialogDescription className="text-xs">
            Accesos rápidos disponibles en mostrador y navegación general.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 pt-3">
          {shortcutSections.map((sec) => {
            const Icon = sec.icon
            return (
              <div key={sec.title} className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Icon className="h-3.5 w-3.5 text-primary" />
                  <span>{sec.title}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {sec.shortcuts.map((sc) => (
                    <div
                      key={sc.key}
                      className="flex items-center justify-between p-2.5 rounded-md bg-muted/40 border border-border/60 text-xs gap-2"
                    >
                      <span className="text-muted-foreground text-xs">{sc.desc}</span>
                      <kbd className="px-2 py-0.5 rounded bg-card text-foreground font-mono font-bold text-[11px] border border-border shrink-0">
                        {sc.key}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}
