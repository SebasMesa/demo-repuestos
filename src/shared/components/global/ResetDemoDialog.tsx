import { useUIStore } from '@/stores/uiStore'
import { usePosCartStore } from '@/stores/posCartStore'
import { useGuidedTourStore } from '@/stores/guidedTourStore'
import { demoStore } from '@/data/repositories'
import { queryClient } from '@/app/queryClient'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { RotateCcw } from 'lucide-react'
import { toast } from 'sonner'

export function ResetDemoDialog() {
  const isOpen = useUIStore((s) => s.isResetDemoOpen)
  const setIsOpen = useUIStore((s) => s.setResetDemoOpen)

  const handleConfirmReset = () => {
    demoStore.reset()
    usePosCartStore.getState().resetAll()
    useGuidedTourStore.getState().resetTour()
    void queryClient.invalidateQueries()
    setIsOpen(false)
    toast.success('Demo reiniciada', {
      description: 'Se restauraron los datos iniciales de inventario, ventas, cartera y clientes.',
    })
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            Reiniciar datos de la demo
          </DialogTitle>
          <DialogDescription className="pt-1">
            Se borrarán las ventas, abonos, clientes o ajustes guardados en este navegador y se
            cargarán de nuevo los datos iniciales de ejemplo.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="pt-2">
          <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
            Cancelar
          </Button>
          <Button type="button" variant="destructive" onClick={handleConfirmReset}>
            Sí, reiniciar demo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
