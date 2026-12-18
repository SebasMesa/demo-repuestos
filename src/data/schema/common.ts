/**
 * Entidad base multi-inquilino preparada para Row Level Security (RLS) futuro.
 */
export interface BaseEntity {
  id: string
  businessId: string // Tenant ID
  createdAt: string
  updatedAt: string
}

export interface PaginationParams {
  page?: number
  pageSize?: number
}

export interface PaginatedResult<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface DateRangeFilter {
  from?: string // ISO date string YYYY-MM-DD
  to?: string   // ISO date string YYYY-MM-DD
}
