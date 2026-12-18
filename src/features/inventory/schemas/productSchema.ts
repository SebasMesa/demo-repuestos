import { z } from 'zod'

export const productFormSchema = z.object({
  sku: z.string().min(3, 'El SKU debe tener al menos 3 caracteres').toUpperCase(),
  oemCode: z.string().min(2, 'El código OEM o parte de fábrica es requerido'),
  technicalName: z.string().min(5, 'El nombre técnico debe tener al menos 5 caracteres'),
  brand: z.string().min(2, 'La marca fabricante es requerida'),
  category: z.enum([
    'FILTERS',
    'IGNITION',
    'BRAKES',
    'SUSPENSION',
    'ENGINE_BELTS',
    'BATTERIES',
    'LUBRICANTS',
    'POWER_TOOLS',
    'HAND_TOOLS',
    'HEAVY_MACHINERY',
  ]),
  subCategory: z.string().optional(),
  compatibleModels: z.string().min(2, 'Indique al menos un modelo de vehículo o maquinaria compatible'),
  
  // Ubicación física
  rack: z.string().min(1, 'Estante/Rack requerido (ej. R-01)'),
  shelf: z.string().min(1, 'Fila requerida (ej. F-02)'),
  level: z.string().min(1, 'Nivel requerido (ej. N-01)'),
  bin: z.string().min(1, 'Gaveta/Cajón requerido (ej. G-04)'),

  // Costos y Precios
  averageCost: z.number().min(0, 'El costo promedio no puede ser negativo'),
  lastPurchaseCost: z.number().min(0, 'El último costo no puede ser negativo'),
  publicPrice: z.number().min(0, 'El precio al público debe ser mayor o igual a cero'),
  wholesalePrice: z.number().min(0, 'El precio mayorista debe ser mayor o igual a cero'),

  // Existencias
  currentStock: z.number().int().min(0, 'El stock inicial debe ser mayor o igual a cero'),
  minStock: z.number().int().min(1, 'El stock mínimo preventivo debe ser al menos 1 unidad'),
  maxStock: z.number().int().min(2, 'El stock máximo debe ser mayor al mínimo'),

  isKit: z.boolean(),
  isSerialized: z.boolean(),
})

export type ProductFormData = z.infer<typeof productFormSchema>
