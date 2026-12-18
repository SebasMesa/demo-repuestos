import type {
  Product,
  ProductFilters,
  CreateProductInput,
  UpdateProductInput,
  StockAdjustmentInput,
} from '../schema/product'
import type { StockMovement } from '../schema/stock-movement'

export interface ProductRepository {
  getAll(filters?: ProductFilters): Promise<Product[]>
  getById(id: string): Promise<Product | null>
  create(data: CreateProductInput): Promise<Product>
  update(id: string, data: UpdateProductInput): Promise<Product>
  adjustStock(id: string, adjustment: StockAdjustmentInput): Promise<Product>
  getMovementHistory(id: string): Promise<StockMovement[]>
  getSubstitutes(id: string): Promise<Product[]>
}
