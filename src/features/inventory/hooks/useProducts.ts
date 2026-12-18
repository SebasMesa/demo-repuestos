import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { productRepository } from '@/data/repositories'
import type {
  ProductFilters,
  CreateProductInput,
  UpdateProductInput,
  StockAdjustmentInput,
} from '@/data/schema/product'
import { toast } from 'sonner'

export const PRODUCT_QUERY_KEYS = {
  all: ['products'] as const,
  list: (filters?: ProductFilters) => ['products', 'list', filters] as const,
  detail: (id: string) => ['products', 'detail', id] as const,
  kardex: (id: string) => ['products', 'kardex', id] as const,
  substitutes: (id: string) => ['products', 'substitutes', id] as const,
}

export function useProducts(filters?: ProductFilters) {
  return useQuery({
    queryKey: PRODUCT_QUERY_KEYS.list(filters),
    queryFn: () => productRepository.getAll(filters),
  })
}

export function useProduct(id: string | null | undefined) {
  return useQuery({
    queryKey: PRODUCT_QUERY_KEYS.detail(id || ''),
    queryFn: () => (id ? productRepository.getById(id) : null),
    enabled: !!id,
  })
}

export function useProductKardex(id: string | null | undefined) {
  return useQuery({
    queryKey: PRODUCT_QUERY_KEYS.kardex(id || ''),
    queryFn: () => (id ? productRepository.getMovementHistory(id) : []),
    enabled: !!id,
  })
}

export function useProductSubstitutes(id: string | null | undefined) {
  return useQuery({
    queryKey: PRODUCT_QUERY_KEYS.substitutes(id || ''),
    queryFn: () => (id ? productRepository.getSubstitutes(id) : []),
    enabled: !!id,
  })
}

export function useCreateProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateProductInput) => productRepository.create(data),
    onSuccess: (newProd) => {
      queryClient.invalidateQueries({ queryKey: PRODUCT_QUERY_KEYS.all })
      toast.success(`Repuesto "${newProd.technicalName}" registrado con éxito`, {
        description: `SKU: ${newProd.sku} | Stock inicial: ${newProd.currentStock} unidades`,
      })
    },
    onError: (err: Error) => {
      toast.error('Error al registrar repuesto', {
        description: err.message,
      })
    },
  })
}

export function useUpdateProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProductInput }) =>
      productRepository.update(id, data),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: PRODUCT_QUERY_KEYS.all })
      toast.success(`Ficha técnica de "${updated.sku}" actualizada`)
    },
    onError: (err: Error) => {
      toast.error('Error al actualizar repuesto', {
        description: err.message,
      })
    },
  })
}

export function useAdjustStock() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      adjustment,
    }: {
      id: string
      adjustment: StockAdjustmentInput
    }) => {
      return productRepository.adjustStock(id, adjustment)
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: PRODUCT_QUERY_KEYS.all })
      toast.success(`Ajuste de inventario aplicado para "${updated.sku}"`, {
        description: `Nuevo saldo físico en bodega: ${updated.currentStock} unidades`,
      })
    },
    onError: (err: Error) => {
      toast.error('Error al registrar ajuste de stock', {
        description: err.message,
      })
    },
  })
}
