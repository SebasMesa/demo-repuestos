import type {
  Customer,
  CustomerFilters,
  CreateCustomerInput,
  UpdateCustomerInput,
  FleetVehicle,
} from '../schema/customer'
import type { Invoice } from '../schema/invoice'

export interface CustomerRepository {
  getAll(filters?: CustomerFilters): Promise<Customer[]>
  getById(id: string): Promise<Customer | null>
  create(data: CreateCustomerInput): Promise<Customer>
  update(id: string, data: UpdateCustomerInput): Promise<Customer>
  addNote(customerId: string, text: string, userId: string, userName: string): Promise<Customer>
  addFleetVehicle(customerId: string, vehicle: Omit<FleetVehicle, 'id'>): Promise<Customer>
  getCustomerInvoices(customerId: string): Promise<Invoice[]>
}
