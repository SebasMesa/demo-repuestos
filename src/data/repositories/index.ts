import { MockProductRepository } from './mock/mock-product-repository'
import { MockCustomerRepository } from './mock/mock-customer-repository'
import { MockInvoiceRepository } from './mock/mock-invoice-repository'

import type { ProductRepository } from './product-repository'
import type { CustomerRepository } from './customer-repository'
import type { InvoiceRepository } from './invoice-repository'

import { demoStore, type DemoStateStore } from '@/data/storage/demo-storage'

export interface DemoRepositories {
  productRepository: ProductRepository
  customerRepository: CustomerRepository
  invoiceRepository: InvoiceRepository
}

/** Construye un juego completo de repositorios conectado a una instancia de DemoStateStore. */
export function createDemoRepositories(store: DemoStateStore): DemoRepositories {
  const productRepo = new MockProductRepository(store)
  const customerRepo = new MockCustomerRepository(store)
  const invoiceRepo = new MockInvoiceRepository(store)

  return {
    productRepository: productRepo,
    customerRepository: customerRepo,
    invoiceRepository: invoiceRepo,
  }
}

const defaultRepos = createDemoRepositories(demoStore)

export { demoStore }
export const productRepository: ProductRepository = defaultRepos.productRepository
export const customerRepository: CustomerRepository = defaultRepos.customerRepository
export const invoiceRepository: InvoiceRepository = defaultRepos.invoiceRepository

export * from './product-repository'
export * from './customer-repository'
export * from './invoice-repository'
