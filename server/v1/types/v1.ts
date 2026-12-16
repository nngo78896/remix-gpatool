/**
 * @file server/v1/types/v1.ts
 * @description Shared TypeScript contracts for the GPA E-commerce RESTful API v1 (`/api/v1/*`).
 */

export type EntityStatus = 'active' | 'inactive';
export type ScheduleStatus = 'scheduled' | 'running' | 'expired';

export interface V1PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
  next_cursor?: string | null;
  cache_hit?: boolean;
  query_count?: number;
}

export interface V1SuccessResponse<T, M = Record<string, unknown>> {
  success: true;
  data: T;
  meta: M;
}

export interface V1ErrorResponse {
  success: false;
  error_code: string;
  message: string;
  errors?: { field?: string; message: string }[];
}

export interface BrandSummaryDTO {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  origin?: string;
  status: EntityStatus;
}

export interface CategorySummaryDTO {
  id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  level: number;
  image_url: string | null;
  status: EntityStatus;
  is_primary?: boolean;
}

export interface PlacementDTO {
  id?: number | string;
  section_id: string;
  section_code: string;
  position: number;
  status: EntityStatus;
  schedule_status: ScheduleStatus;
  start_at: string | null;
  end_at: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface ProductListDTO {
  id: string;
  sku: string;
  name: string;
  slug: string;
  price: number;
  sale_price: number | null;
  image_url: string | null;
  status: EntityStatus;
  stock_quantity: number;
  sales_count?: number;
  rating?: number;
  brand: BrandSummaryDTO | null;
  brands: BrandSummaryDTO[];
  categories: CategorySummaryDTO[];
  primary_category: CategorySummaryDTO | null;
  placement?: PlacementDTO;
}

export interface HomepageSectionDTO {
  id: string;
  key: string;
  code: string;
  name: string;
  description: string;
  scope: string;
  mode: string;
  status: EntityStatus;
  max_items: number;
  sort_order: number;
  start_at: string | null;
  end_at: string | null;
}

export interface HomepageSectionWithProductsDTO extends HomepageSectionDTO {
  products: ProductListDTO[];
  total_items: number;
}

export type AllowedSortBy =
  | 'id'
  | 'name'
  | 'price'
  | 'sale_price'
  | 'stock_quantity'
  | 'created_at'
  | 'sales_count'
  | 'rating'
  | 'position';

export type SortOrder = 'asc' | 'desc';

export interface BrandProductsQuery {
  brandIdOrSlug: string;
  page: number;
  limit: number;
  categoryId?: string;
  status?: EntityStatus;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  keyword?: string;
  sortBy: AllowedSortBy;
  sortOrder: SortOrder;
}

export interface CategoryProductsQuery {
  categoryIdOrSlug: string;
  includeDescendants: boolean;
  page: number;
  limit: number;
  brandId?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  keyword?: string;
  sortBy: AllowedSortBy;
  sortOrder: SortOrder;
}

export interface HomepageSectionProductsQuery {
  sectionId?: string;
  sectionCode?: string;
  page: number;
  limit: number;
  brandId?: string;
  categoryId?: string;
}

export interface UnifiedProductsQuery {
  brandId?: string;
  categoryId?: string;
  includeDescendants: boolean;
  sectionId?: string;
  sectionCode?: string;
  keyword?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  page: number;
  limit: number;
  cursor?: string;
  sortBy: AllowedSortBy;
  sortOrder: SortOrder;
}

export interface AdminSectionProductsQuery {
  sectionId: string;
  status?: EntityStatus;
  scheduleStatus?: ScheduleStatus;
  productStatus?: EntityStatus;
  keyword?: string;
  brandId?: string;
  categoryId?: string;
  sortBy: 'position' | 'id' | 'name' | 'price' | 'stock_quantity' | 'updated_at';
  sortOrder: SortOrder;
  page: number;
  limit: number;
}
