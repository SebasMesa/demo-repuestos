import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { invoiceRepository } from '@/data/repositories'
import type { InvoiceFilters, CreateInvoiceInput, PaymentMethod } from '@/data/schema/invoice'
import { PRODUCT_QUERY_KEYS } from '@/features/inventory/hooks/useProducts'
import { CUSTOMER_QUERY_KEYS } from '@/features/customers/hooks/useCustomers'
import { toast } from 'sonner'

export const INVOICE_QUERY_KEYS = {
  all: ['invoices'] as const,
  list: (filters?: InvoiceFilters) => ['invoices', 'list', filters] as const,
  detail: (id: string) => ['invoices', 'detail', id] as const,
  receivables: ['invoices', 'receivables'] as const,
}

export function useInvoices(filters?: InvoiceFilters) {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.list(filters),
    queryFn: () => invoiceRepository.getAll(filters),
  })
}

export function useInvoice(id: string | null | undefined) {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.detail(id || ''),
    queryFn: () => (id ? invoiceRepository.getById(id) : null),
    enabled: !!id,
  })
}

export function useReceivables() {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.receivables,
    queryFn: () => invoiceRepository.getReceivables(),
  })
}

export function useCreateInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      data,
      sellerId,
      sellerName,
    }: {
      data: CreateInvoiceInput
      sellerId: string
      sellerName: string
    }) => invoiceRepository.create(data, sellerId, sellerName),
    onSuccess: (newInv) => {
      queryClient.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: PRODUCT_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: CUSTOMER_QUERY_KEYS.all })
      toast.success(`Factura ${newInv.number} emitida exitosamente`, {
        description: `Total facturado: $ ${newInv.total.toLocaleString('es-CO')} | Cliente: ${newInv.customerName}`,
      })
    },
    onError: (err: Error) => {
      toast.error('Error al emitir factura', {
        description: err.message,
      })
    },
  })
}

export function useAddPayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      invoiceId,
      payment,
    }: {
      invoiceId: string
      payment: {
        amount: number
        method: PaymentMethod
        reference?: string
        notes?: string
        userId: string
        userName: string
      }
    }) => invoiceRepository.addPayment(invoiceId, payment),
    onSuccess: (updatedInv) => {
      queryClient.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: CUSTOMER_QUERY_KEYS.all })
      toast.success(`Abono registrado en ${updatedInv.number}`, {
        description: `Nuevo saldo pendiente: $ ${updatedInv.balance.toLocaleString('es-CO')}`,
      })
    },
    onError: (err: Error) => {
      toast.error('Error al registrar abono', {
        description: err.message,
      })
    },
  })
}

export function useCancelInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      invoiceId,
      reason,
      userId,
      userName,
    }: {
      invoiceId: string
      reason: string
      userId: string
      userName: string
    }) => {
      return invoiceRepository.cancel(invoiceId, reason, userId, userName)
    },
    onSuccess: (cancelledInv) => {
      queryClient.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: PRODUCT_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: CUSTOMER_QUERY_KEYS.all })
      toast.success(`Factura ${cancelledInv.number} anulada`, {
        description: 'Las unidades de repuestos han sido restauradas al stock de bodega.',
      })
    },
    onError: (err: Error) => {
      toast.error('Error al anular factura', {
        description: err.message,
      })
    },
  })
}
