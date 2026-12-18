import { useForm, type SubmitHandler } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/components/ui/select'
import { productFormSchema, type ProductFormData } from '../schemas/productSchema'
import { useCreateProduct } from '../hooks/useProducts'
import { CATEGORY_LABELS } from '@/domain'
import type { TechnicalCategory } from '@/data/schema/product'
import { PlusCircle } from 'lucide-react'

const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS) as Array<[TechnicalCategory, string]>

interface ProductFormDialogProps {
  open: boolean
  onClose: () => void
}

export function ProductFormDialog({ open, onClose }: ProductFormDialogProps) {
  const createProductMutation = useCreateProduct()

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormData>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      sku: '',
      oemCode: '',
      technicalName: '',
      brand: '',
      category: 'FILTERS',
      subCategory: '',
      compatibleModels: '',
      rack: 'R-01',
      shelf: 'F-01',
      level: 'N-01',
      bin: 'G-01',
      averageCost: 0,
      lastPurchaseCost: 0,
      publicPrice: 0,
      wholesalePrice: 0,
      currentStock: 10,
      minStock: 5,
      maxStock: 50,
      isKit: false,
      isSerialized: false,
    },
  })

  const onSubmit: SubmitHandler<ProductFormData> = async (data) => {
    try {
      const modelsArray = data.compatibleModels
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean)

      await createProductMutation.mutateAsync({
        sku: data.sku,
        oemCode: data.oemCode,
        technicalName: data.technicalName,
        brand: data.brand,
        category: data.category,
        subCategory: data.subCategory || undefined,
        compatibleModels: modelsArray,
        location: {
          rack: data.rack,
          shelf: data.shelf,
          level: data.level,
          bin: data.bin,
        },
        averageCost: Number(data.averageCost),
        lastPurchaseCost: Number(data.lastPurchaseCost || data.averageCost),
        publicPrice: Number(data.publicPrice),
        wholesalePrice: Number(data.wholesalePrice),
        currentStock: Number(data.currentStock),
        minStock: Number(data.minStock),
        maxStock: Number(data.maxStock),
        isKit: data.isKit,
        isSerialized: data.isSerialized,
      })
      reset()
      onClose()
    } catch {
      // Error manejado en mutation
    }
  }

  const handleClose = () => {
    reset()
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-6">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary">
            <PlusCircle className="h-5 w-5" />
            <DialogTitle>Registrar Nuevo Repuesto / Mercancía</DialogTitle>
          </div>
          <DialogDescription>
            Complete la ficha técnica, ubicación en bodega y listas de precios para el catálogo.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 overflow-y-auto flex-1 pr-1">
          {/* Identificadores Principales */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="sku">SKU Interno (Código de Bodega)</Label>
              <Input id="sku" placeholder="Ej. FIL-NOR-099" {...register('sku')} />
              {errors.sku && <p className="text-xs text-destructive">{errors.sku.message}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="oemCode">Código OEM / Número de Parte Original</Label>
              <Input id="oemCode" placeholder="Ej. OEM-0099" {...register('oemCode')} />
              {errors.oemCode && <p className="text-xs text-destructive">{errors.oemCode.message}</p>}
            </div>
          </div>

          {/* Nombre Técnico y Marca */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <Label htmlFor="technicalName">Nombre Técnico Descriptivo</Label>
              <Input
                id="technicalName"
                placeholder="Ej. Filtro de Aceite Blindado Norvel P3314"
                {...register('technicalName')}
              />
              {errors.technicalName && (
                <p className="text-xs text-destructive">{errors.technicalName.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="brand">Marca Fabricante</Label>
              <Input id="brand" placeholder="Ej. Norvel, Frenara, Correal" {...register('brand')} />
              {errors.brand && <p className="text-xs text-destructive">{errors.brand.message}</p>}
            </div>
          </div>

          {/* Categoría */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="category">Categoría Técnica</Label>
              <Select
                defaultValue="FILTERS"
                onValueChange={(val) => setValue('category', val as ProductFormData['category'])}
              >
                <SelectTrigger id="category">
                  <SelectValue placeholder="Seleccione categoría..." />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORY_OPTIONS.map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="compatibleModels">Modelos Compatibles (separados por coma)</Label>
              <Input
                id="compatibleModels"
                placeholder="Ej. Toyota Hilux 2.8, Chevrolet D-Max"
                {...register('compatibleModels')}
              />
              {errors.compatibleModels && (
                <p className="text-xs text-destructive">{errors.compatibleModels.message}</p>
              )}
            </div>
          </div>

          {/* Ubicación Física en Bodega */}
          <div className="p-3 rounded-lg bg-muted/40 border border-border space-y-2">
            <Label className="text-xs font-semibold text-primary">Ubicación Física en Bodega</Label>
            <div className="grid grid-cols-4 gap-2">
              <div>
                <Label htmlFor="rack" className="text-[10px] text-muted-foreground">Rack / Estante</Label>
                <Input id="rack" placeholder="R-01" {...register('rack')} />
              </div>
              <div>
                <Label htmlFor="shelf" className="text-[10px] text-muted-foreground">Fila / Repisa</Label>
                <Input id="shelf" placeholder="F-01" {...register('shelf')} />
              </div>
              <div>
                <Label htmlFor="level" className="text-[10px] text-muted-foreground">Nivel</Label>
                <Input id="level" placeholder="N-02" {...register('level')} />
              </div>
              <div>
                <Label htmlFor="bin" className="text-[10px] text-muted-foreground">Gaveta / Cajón</Label>
                <Input id="bin" placeholder="G-05" {...register('bin')} />
              </div>
            </div>
          </div>

          {/* Costos y Precios */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="space-y-1">
              <Label htmlFor="averageCost">Costo Unit. Compra (COP)</Label>
              <Input
                id="averageCost"
                type="number"
                step="500"
                placeholder="25000"
                {...register('averageCost', { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="publicPrice">Precio Venta Público (COP)</Label>
              <Input
                id="publicPrice"
                type="number"
                step="500"
                placeholder="42000"
                {...register('publicPrice', { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="wholesalePrice">Precio Mayorista (COP)</Label>
              <Input
                id="wholesalePrice"
                type="number"
                step="500"
                placeholder="35000"
                {...register('wholesalePrice', { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="currentStock">Stock Inicial</Label>
              <Input
                id="currentStock"
                type="number"
                step="1"
                placeholder="20"
                {...register('currentStock', { valueAsNumber: true })}
              />
            </div>
          </div>

          {/* Umbrales Preventivos */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="minStock">Stock Mínimo Preventivo (Alerta)</Label>
              <Input
                id="minStock"
                type="number"
                step="1"
                placeholder="5"
                {...register('minStock', { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="maxStock">Stock Máximo Deseado</Label>
              <Input
                id="maxStock"
                type="number"
                step="1"
                placeholder="50"
                {...register('maxStock', { valueAsNumber: true })}
              />
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Registrando...' : 'Guardar Repuesto'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
