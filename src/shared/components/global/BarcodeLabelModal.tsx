import { useState } from 'react'
import type { Product } from '@/data/schema/product'
import { formatCOP } from '@/shared/lib/currency'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { Label } from '@/shared/components/ui/label'
import { Input } from '@/shared/components/ui/input'
import { Printer, Barcode } from 'lucide-react'
import { toast } from 'sonner'

interface BarcodeLabelModalProps {
  product: Product | null
  open: boolean
  onClose: () => void
}

export function BarcodeLabelModal({ product, open, onClose }: BarcodeLabelModalProps) {
  const [copies, setCopies] = useState<number>(1)
  const [labelFormat, setLabelFormat] = useState<'shelf' | 'product'>('shelf')

  if (!product) return null

  const handlePrint = () => {
    toast.success(`Enviando ${copies} etiqueta(s) a la impresora térmica de códigos de barra...`)
    window.print()
  }

  // Generador simulado de barras para código 128
  const renderBarcodeBars = (code: string) => {
    const bars: boolean[] = []
    for (let i = 0; i < code.length; i++) {
      const charCode = code.charCodeAt(i)
      bars.push(charCode % 2 === 0)
      bars.push(charCode % 3 === 0)
      bars.push(true)
      bars.push(charCode % 4 === 0)
      bars.push(false)
    }
    return (
      <div className="flex items-end justify-center h-12 gap-[1.5px] px-2 py-1 bg-white">
        {bars.map((isBlack, idx) => (
          <div
            key={idx}
            className={`w-[2px] ${isBlack ? 'bg-black h-full' : 'bg-transparent h-full'}`}
          />
        ))}
      </div>
    )
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md border-border bg-card shadow-2xl p-6">
        <DialogHeader className="pb-3 border-b border-border/80">
          <DialogTitle className="text-sm font-bold flex items-center gap-2 text-foreground">
            <Barcode className="h-5 w-5 text-primary" />
            Impresión de Rótulo / Etiqueta de Bodega
          </DialogTitle>
          <DialogDescription className="text-xs">
            Etiqueta adhesiva para identificación en góndola o caja de repuesto
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Format selector */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setLabelFormat('shelf')}
              className={`flex-1 py-1.5 px-3 rounded-md text-xs font-medium border transition-all cursor-pointer ${
                labelFormat === 'shelf'
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-muted/40 text-muted-foreground border-border hover:bg-muted'
              }`}
            >
              Rótulo de Estantería (50x30mm)
            </button>
            <button
              type="button"
              onClick={() => setLabelFormat('product')}
              className={`flex-1 py-1.5 px-3 rounded-md text-xs font-medium border transition-all cursor-pointer ${
                labelFormat === 'product'
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-muted/40 text-muted-foreground border-border hover:bg-muted'
              }`}
            >
              Etiqueta de Caja (80x40mm)
            </button>
          </div>

          {/* Label Preview Card (Thermal Appearance) */}
          <div className="p-4 rounded-lg bg-zinc-100 dark:bg-zinc-900 border-2 border-dashed border-zinc-400 dark:border-zinc-700 flex justify-center">
            <div className="w-72 bg-white text-black p-3.5 rounded shadow-md font-sans select-none border border-zinc-300">
              {/* Top Header */}
              <div className="flex items-center justify-between border-b border-black/30 pb-1.5 mb-2">
                <span className="text-[10px] font-bold tracking-wider uppercase">Repuestos La Muestra</span>
                <span className="text-[10px] font-mono font-bold bg-black text-white px-1.5 py-0.2 rounded">
                  {product.location.rack}-{product.location.shelf}-{product.location.level}
                </span>
              </div>

              {/* Product Info */}
              <div className="space-y-1 mb-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-mono font-black tracking-tight">{product.sku}</span>
                  <span className="text-[10px] font-bold uppercase">{product.brand}</span>
                </div>
                <p className="text-[11px] font-semibold leading-tight line-clamp-2">{product.technicalName}</p>
                {product.oemCode && (
                  <p className="text-[9px] font-mono text-zinc-600">OEM: {product.oemCode}</p>
                )}
              </div>

              {/* Barcode Graphic */}
              <div className="my-2 border-t border-b border-zinc-200 py-1 flex flex-col items-center">
                {renderBarcodeBars(product.sku)}
                <span className="font-mono text-[9px] tracking-widest mt-0.5">{product.sku}</span>
              </div>

              {/* Price & Location */}
              <div className="flex items-end justify-between pt-1">
                <div>
                  <span className="text-[8px] uppercase text-zinc-500 block">Precio IVA Incl:</span>
                  <span className="text-sm font-mono font-black text-black">
                    {formatCOP(product.publicPrice)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[8px] uppercase text-zinc-500 block">Ubicación:</span>
                  <span className="text-[10px] font-mono font-bold">
                    {product.location.rack} • {product.location.shelf}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Print Controls */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <Label className="text-xs">Copias:</Label>
              <Input
                type="number"
                min={1}
                max={50}
                value={copies}
                onChange={(e) => setCopies(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-16 h-8 text-xs font-mono text-center"
              />
            </div>

            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
                Cerrar
              </Button>
              <Button size="sm" onClick={handlePrint} className="gap-1.5 text-xs">
                <Printer className="h-3.5 w-3.5" />
                Imprimir Etiqueta
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
