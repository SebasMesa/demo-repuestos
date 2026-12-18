import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { customerRepository } from '@/data/repositories'
import type {
  CustomerFilters,
  CreateCustomerInput,
  UpdateCustomerInput,
  FleetVehicle,
} from '@/data/schema/customer'
import { toast } from 'sonner'

export const CUSTOMER_QUERY_KEYS = {
  all: ['customers'] as const,
  list: (filters?: CustomerFilters) => ['customers', 'list', filters] as const,
  detail: (id: string) => ['customers', 'detail', id] as const,
  invoices: (id: string) => ['customers', 'invoices', id] as const,
}

export function useCustomers(filters?: CustomerFilters) {
  return useQuery({
    queryKey: CUSTOMER_QUERY_KEYS.list(filters),
    queryFn: () => customerRepository.getAll(filters),
  })
}

export function useCustomer(id: string | null | undefined) {
  return useQuery({
    queryKey: CUSTOMER_QUERY_KEYS.detail(id || ''),
    queryFn: () => (id ? customerRepository.getById(id) : null),
    enabled: !!id,
  })
}

export function useCustomerInvoices(id: string | null | undefined) {
  return useQuery({
    queryKey: CUSTOMER_QUERY_KEYS.invoices(id || ''),
    queryFn: () => (id ? customerRepository.getCustomerInvoices(id) : []),
    enabled: !!id,
  })
}

export function useCreateCustomer() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateCustomerInput) => customerRepository.create(data),
    onSuccess: (newCust) => {
      queryClient.invalidateQueries({ queryKey: CUSTOMER_QUERY_KEYS.all })
      toast.success(`Cliente "${newCust.name}" registrado`, {
        description: `${newCust.docType}: ${newCust.docNumber}`,
      })
    },
    onError: (err: Error) => {
      toast.error('Error al registrar cliente', {
        description: err.message,
      })
    },
  })
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCustomerInput }) =>
      customerRepository.update(id, data),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: CUSTOMER_QUERY_KEYS.all })
      toast.success(`Datos de "${updated.name}" actualizados`)
    },
    onError: (err: Error) => {
      toast.error('Error al actualizar cliente', {
        description: err.message,
      })
    },
  })
}

export function useAddCustomerNote() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      customerId,
      text,
      userId,
      userName,
    }: {
      customerId: string
      text: string
      userId: string
      userName: string
    }) => customerRepository.addNote(customerId, text, userId, userName),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: CUSTOMER_QUERY_KEYS.detail(updated.id) })
      queryClient.invalidateQueries({ queryKey: CUSTOMER_QUERY_KEYS.all })
      toast.success('Nota interna agregada a la bitácora del cliente')
    },
    onError: (err: Error) => {
      toast.error('Error al registrar nota', {
        description: err.message,
      })
    },
  })
}

export function useAddFleetVehicle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      customerId,
      vehicle,
    }: {
      customerId: string
      vehicle: Omit<FleetVehicle, 'id'>
    }) => customerRepository.addFleetVehicle(customerId, vehicle),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: CUSTOMER_QUERY_KEYS.detail(updated.id) })
      queryClient.invalidateQueries({ queryKey: CUSTOMER_QUERY_KEYS.all })
      toast.success('Vehículo / máquina agregada a la flotilla del cliente')
    },
    onError: (err: Error) => {
      toast.error('Error al registrar maquinaria en la flotilla', {
        description: err.message,
      })
    },
  })
}
