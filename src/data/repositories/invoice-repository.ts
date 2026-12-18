import type {
  Invoice,
  InvoiceFilters,
  CreateInvoiceInput,
  PaymentMethod,
} from '../schema/invoice'

export interface InvoiceRepository {
  getAll(filters?: InvoiceFilters): Promise<Invoice[]>
  getById(id: string): Promise<Invoice | null>
  create(data: CreateInvoiceInput, sellerId: string, sellerName: string): Promise<Invoice>
  addPayment(
    invoiceId: string,
    payment: {
      amount: number
      method: PaymentMethod
      reference?: string
      notes?: string
      userId: string
      userName: string
    }
  ): Promise<Invoice>
  cancel(invoiceId: string, reason: string, userId: string, userName: string): Promise<Invoice>
  getReceivables(): Promise<Invoice[]>
}
