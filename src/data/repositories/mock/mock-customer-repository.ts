import type { CustomerRepository } from '../customer-repository'
import type {
  Customer,
  CustomerFilters,
  CreateCustomerInput,
  UpdateCustomerInput,
  FleetVehicle,
} from '../../schema/customer'
import type { Invoice } from '../../schema/invoice'
import { DEMO_BUSINESS_ID } from '@/domain'
import type { DemoStateStore } from '@/data/storage/demo-storage'
import { simulateLatency } from './delay'

function nextCustomerId(customers: ReadonlyArray<Customer>): string {
  let max = 0
  for (const c of customers) {
    const match = /^cust_(\d+)$/.exec(c.id)
    if (match) {
      max = Math.max(max, Number(match[1]))
    }
  }
  return `cust_${String(max + 1).padStart(2, '0')}`
}

export class MockCustomerRepository implements CustomerRepository {
  private readonly store: DemoStateStore

  constructor(store: DemoStateStore) {
    this.store = store
  }

  async getAll(filters?: CustomerFilters): Promise<Customer[]> {
    await simulateLatency(this.store.delayMs)
    let result = this.store.getSnapshot().clientes

    if (filters) {
      if (filters.query) {
        const q = filters.query.toLowerCase().trim()
        result = result.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.docNumber.includes(q) ||
            c.email.toLowerCase().includes(q) ||
            (c.contactPerson && c.contactPerson.toLowerCase().includes(q))
        )
      }

      if (filters.segment) {
        result = result.filter((c) => c.segment === filters.segment)
      }

      if (filters.city) {
        result = result.filter((c) => c.city.toLowerCase() === filters.city?.toLowerCase())
      }

      if (filters.hasDebt) {
        result = result.filter((c) => c.usedCredit > 0)
      }
    }

    return result
  }

  async getById(id: string): Promise<Customer | null> {
    await simulateLatency(this.store.delayMs)
    const customer = this.store.getSnapshot().clientes.find((c) => c.id === id)
    return customer ?? null
  }

  async create(data: CreateCustomerInput): Promise<Customer> {
    await simulateLatency(this.store.delayMs)

    return this.store.mutate((draft) => {
      const now = new Date().toISOString()
      const newCustomer: Customer = {
        ...data,
        id: nextCustomerId(draft.clientes),
        businessId: DEMO_BUSINESS_ID,
        discountPercentage: data.discountPercentage ?? 0,
        creditLimit: data.creditLimit ?? 0,
        usedCredit: 0,
        creditGraceDays: data.creditGraceDays ?? 0,
        fleet: data.fleet ?? [],
        internalNotes: [],
        createdAt: now,
        updatedAt: now,
      }

      draft.clientes.unshift(newCustomer)
      return newCustomer
    })
  }

  async update(id: string, data: UpdateCustomerInput): Promise<Customer> {
    await simulateLatency(this.store.delayMs)

    return this.store.mutate((draft) => {
      const index = draft.clientes.findIndex((c) => c.id === id)
      if (index === -1) {
        throw new Error(`Cliente con ID ${id} no encontrado`)
      }

      const current = draft.clientes[index]!
      const updated: Customer = {
        ...current,
        ...data,
        updatedAt: new Date().toISOString(),
      }

      draft.clientes[index] = updated
      return updated
    })
  }

  async addNote(
    customerId: string,
    text: string,
    userId: string,
    userName: string
  ): Promise<Customer> {
    await simulateLatency(this.store.delayMs)

    return this.store.mutate((draft) => {
      const customer = draft.clientes.find((c) => c.id === customerId)
      if (!customer) {
        throw new Error(`Cliente con ID ${customerId} no encontrado`)
      }

      const now = new Date().toISOString()
      customer.internalNotes.unshift({
        id: `note_${customer.id}_${customer.internalNotes.length + 1}`,
        createdAt: now,
        userId,
        userName,
        text,
      })
      customer.updatedAt = now
      return customer
    })
  }

  async addFleetVehicle(
    customerId: string,
    vehicle: Omit<FleetVehicle, 'id'>
  ): Promise<Customer> {
    await simulateLatency(this.store.delayMs)

    return this.store.mutate((draft) => {
      const customer = draft.clientes.find((c) => c.id === customerId)
      if (!customer) {
        throw new Error(`Cliente con ID ${customerId} no encontrado`)
      }

      customer.fleet.push({
        ...vehicle,
        id: `fl_${customer.id}_${customer.fleet.length + 1}`,
      })
      customer.updatedAt = new Date().toISOString()
      return customer
    })
  }

  async getCustomerInvoices(customerId: string): Promise<Invoice[]> {
    await simulateLatency(this.store.delayMs)
    return this.store
      .getSnapshot()
      .facturas.filter((inv) => inv.customerId === customerId)
      .sort((a, b) => new Date(b.issueDate).getTime() - new Date(a.issueDate).getTime())
  }
}
