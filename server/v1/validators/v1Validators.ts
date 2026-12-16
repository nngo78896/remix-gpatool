/**
 * @file server/v1/validators/v1Validators.ts
 * @description Strict input validation & sanitization layer for `/api/v1/*` endpoints.
 * Blocks SQL injection payloads, enforces strict sort whitelists, and returns HTTP 422 on invalid parameters.
 */

import type {
  AdminSectionProductsQuery,
  AllowedSortBy,
  BrandProductsQuery,
  CategoryProductsQuery,
  EntityStatus,
  HomepageSectionProductsQuery,
  ScheduleStatus,
  SortOrder,
  UnifiedProductsQuery,
} from '../types/v1';
import { V1ApiError } from '../utils/response';

const SAFE_IDENTIFIER_RE = /^[a-zA-Z0-9_-]{1,120}$/;
const SAFE_CODE_RE = /^[a-zA-Z0-9_-]{1,120}$/;
const SQL_INJECTION_SIGNAL_RE =
  /(;\s*(drop|delete|truncate|alter|update|insert|exec|union)\b|--\s|\/\*|\*\/|\bunion\s+select\b|\bor\s+1\s*=\s*1\b)/i;

const PRODUCT_SORT_WHITELIST: ReadonlySet<AllowedSortBy> = new Set([
  'id',
  'name',
  'price',
  'sale_price',
  'stock_quantity',
  'created_at',
  'sales_count',
  'rating',
  'position',
]);

const ADMIN_SECTION_SORT_WHITELIST = new Set([
  'position',
  'id',
  'name',
  'price',
  'stock_quantity',
  'updated_at',
] as const);

function firstScalar(raw: unknown): string | undefined {
  if (Array.isArray(raw)) {
    return typeof raw[0] === 'string' ? raw[0] : undefined;
  }
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'number') return String(raw);
  return undefined;
}

function validateSafeIdOrSlug(raw: unknown, field: string): string {
  const val = firstScalar(raw)?.trim() ?? '';
  if (!val || !SAFE_IDENTIFIER_RE.test(val) || SQL_INJECTION_SIGNAL_RE.test(val)) {
    throw new V1ApiError(422, 'VALIDATION_ERROR', `Tham số ${field} không hợp lệ.`, [
      { field, message: `${field} chỉ được chứa chữ, số, dấu '-' hoặc '_'.` },
    ]);
  }
  return val;
}

function validateOptionalSafeId(raw: unknown, field: string): string | undefined {
  const val = firstScalar(raw)?.trim();
  if (!val) return undefined;
  return validateSafeIdOrSlug(val, field);
}

function validateOptionalCode(raw: unknown, field: string): string | undefined {
  const val = firstScalar(raw)?.trim();
  if (!val) return undefined;
  if (!SAFE_CODE_RE.test(val) || SQL_INJECTION_SIGNAL_RE.test(val)) {
    throw new V1ApiError(422, 'VALIDATION_ERROR', `Tham số ${field} không hợp lệ.`, [
      { field, message: `${field} không đúng định dạng.` },
    ]);
  }
  return val;
}

function parsePositiveInt(
  raw: unknown,
  field: string,
  defaultVal: number,
  min: number,
  max: number
): number {
  const scalar = firstScalar(raw);
  if (scalar === undefined || scalar === '') return defaultVal;
  if (!/^-?\d+$/.test(scalar.trim())) {
    throw new V1ApiError(422, 'VALIDATION_ERROR', `Tham số ${field} phải là số nguyên.`, [
      { field, message: `${field} không hợp lệ.` },
    ]);
  }
  const num = Number(scalar.trim());
  if (!Number.isSafeInteger(num) || num < min || num > max) {
    throw new V1ApiError(
      422,
      'VALIDATION_ERROR',
      `Tham số ${field} phải nằm trong khoảng ${min}..${max}.`,
      [{ field, message: `${field} ngoài giới hạn cho phép (${min}..${max}).` }]
    );
  }
  return num;
}

function parseOptionalNonNegativeNumber(raw: unknown, field: string): number | undefined {
  const scalar = firstScalar(raw)?.trim();
  if (!scalar) return undefined;
  if (!/^-?\d+(\.\d+)?$/.test(scalar)) {
    throw new V1ApiError(422, 'VALIDATION_ERROR', `Tham số ${field} phải là số hợp lệ.`, [
      { field, message: `${field} phải là giá trị số.` },
    ]);
  }
  const num = Number(scalar);
  if (!Number.isFinite(num) || num < 0) {
    throw new V1ApiError(422, 'VALIDATION_ERROR', `Tham số ${field} không được âm.`, [
      { field, message: `${field} phải >= 0.` },
    ]);
  }
  return num;
}

function parseOptionalBoolean(raw: unknown, field: string): boolean | undefined {
  const scalar = firstScalar(raw)?.trim().toLowerCase();
  if (scalar === undefined || scalar === '') return undefined;
  if (scalar === 'true' || scalar === '1') return true;
  if (scalar === 'false' || scalar === '0') return false;
  throw new V1ApiError(422, 'VALIDATION_ERROR', `Tham số ${field} phải là boolean (true/false).`, [
    { field, message: `${field} chỉ chấp nhận true, false, 1 hoặc 0.` },
  ]);
}

function parseOptionalKeyword(raw: unknown): string | undefined {
  const scalar = firstScalar(raw)?.trim();
  if (!scalar) return undefined;
  if (scalar.length > 150) {
    throw new V1ApiError(422, 'VALIDATION_ERROR', 'Từ khóa tìm kiếm tối đa 150 ký tự.', [
      { field: 'keyword', message: 'keyword vượt quá 150 ký tự.' },
    ]);
  }
  if (SQL_INJECTION_SIGNAL_RE.test(scalar)) {
    throw new V1ApiError(422, 'VALIDATION_ERROR', 'Từ khóa chứa ký tự không hợp lệ.', [
      { field: 'keyword', message: 'keyword chứa chuỗi không an toàn.' },
    ]);
  }
  return scalar;
}

function parseSortBy(raw: unknown, defaultSort: AllowedSortBy): AllowedSortBy {
  const scalar = firstScalar(raw)?.trim();
  if (!scalar) return defaultSort;
  if (!PRODUCT_SORT_WHITELIST.has(scalar as AllowedSortBy)) {
    throw new V1ApiError(
      422,
      'VALIDATION_ERROR',
      `Tham số sort_by "${scalar}" không nằm trong danh sách cho phép.`,
      [
        {
          field: 'sort_by',
          message: `Cho phép: ${Array.from(PRODUCT_SORT_WHITELIST).join(', ')}.`,
        },
      ]
    );
  }
  return scalar as AllowedSortBy;
}

function parseSortOrder(raw: unknown, defaultOrder: SortOrder = 'desc'): SortOrder {
  const scalar = firstScalar(raw)?.trim().toLowerCase();
  if (!scalar) return defaultOrder;
  if (scalar === 'asc' || scalar === 'desc') return scalar;
  throw new V1ApiError(422, 'VALIDATION_ERROR', 'Tham số sort_order chỉ nhận asc hoặc desc.', [
    { field: 'sort_order', message: 'Chỉ chấp nhận asc hoặc desc.' },
  ]);
}

function parseOptionalStatus(raw: unknown, field: string): EntityStatus | undefined {
  const scalar = firstScalar(raw)?.trim().toLowerCase();
  if (!scalar) return undefined;
  if (scalar === 'active' || scalar === 'inactive') return scalar;
  throw new V1ApiError(422, 'VALIDATION_ERROR', `Tham số ${field} chỉ nhận active hoặc inactive.`, [
    { field, message: 'Chỉ chấp nhận active hoặc inactive.' },
  ]);
}

function parseOptionalScheduleStatus(raw: unknown): ScheduleStatus | undefined {
  const scalar = firstScalar(raw)?.trim().toLowerCase();
  if (!scalar) return undefined;
  if (scalar === 'scheduled' || scalar === 'running' || scalar === 'expired') return scalar;
  throw new V1ApiError(
    422,
    'VALIDATION_ERROR',
    'Tham số schedule_status chỉ nhận scheduled, running hoặc expired.',
    [{ field: 'schedule_status', message: 'Chỉ nhận scheduled, running hoặc expired.' }]
  );
}

function assertPriceRange(minPrice?: number, maxPrice?: number): void {
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw new V1ApiError(
      422,
      'VALIDATION_ERROR',
      'min_price không được lớn hơn max_price.',
      [{ field: 'min_price', message: 'min_price phải <= max_price.' }]
    );
  }
}

export function validateBrandProductsRequest(
  brandParam: unknown,
  query: Record<string, unknown>
): BrandProductsQuery {
  const minPrice = parseOptionalNonNegativeNumber(query.min_price, 'min_price');
  const maxPrice = parseOptionalNonNegativeNumber(query.max_price, 'max_price');
  assertPriceRange(minPrice, maxPrice);

  return {
    brandIdOrSlug: validateSafeIdOrSlug(brandParam, 'brand_id'),
    page: parsePositiveInt(query.page, 'page', 1, 1, 10000),
    limit: parsePositiveInt(query.limit, 'limit', 20, 1, 100),
    categoryId: validateOptionalSafeId(query.category_id, 'category_id'),
    status: parseOptionalStatus(query.status, 'status'),
    minPrice,
    maxPrice,
    inStock: parseOptionalBoolean(query.in_stock, 'in_stock'),
    keyword: parseOptionalKeyword(query.keyword),
    sortBy: parseSortBy(query.sort_by, 'sales_count'),
    sortOrder: parseSortOrder(query.sort_order, 'desc'),
  };
}

export function validateCategoryProductsRequest(
  categoryParam: unknown,
  query: Record<string, unknown>
): CategoryProductsQuery {
  const minPrice = parseOptionalNonNegativeNumber(query.min_price, 'min_price');
  const maxPrice = parseOptionalNonNegativeNumber(query.max_price, 'max_price');
  assertPriceRange(minPrice, maxPrice);
  const includeDescendants = parseOptionalBoolean(query.include_descendants, 'include_descendants');

  return {
    categoryIdOrSlug: validateSafeIdOrSlug(categoryParam, 'category_id'),
    includeDescendants: includeDescendants ?? true,
    page: parsePositiveInt(query.page, 'page', 1, 1, 10000),
    limit: parsePositiveInt(query.limit, 'limit', 20, 1, 100),
    brandId: validateOptionalSafeId(query.brand_id, 'brand_id'),
    minPrice,
    maxPrice,
    inStock: parseOptionalBoolean(query.in_stock, 'in_stock'),
    keyword: parseOptionalKeyword(query.keyword),
    sortBy: parseSortBy(query.sort_by, 'sales_count'),
    sortOrder: parseSortOrder(query.sort_order, 'desc'),
  };
}

export function validateHomepageSectionByIdRequest(
  sectionIdParam: unknown,
  query: Record<string, unknown>
): HomepageSectionProductsQuery {
  return {
    sectionId: validateSafeIdOrSlug(sectionIdParam, 'section_id'),
    page: parsePositiveInt(query.page, 'page', 1, 1, 10000),
    limit: parsePositiveInt(query.limit, 'limit', 12, 1, 100),
    brandId: validateOptionalSafeId(query.brand_id, 'brand_id'),
    categoryId: validateOptionalSafeId(query.category_id, 'category_id'),
  };
}

export function validateHomepageSectionByCodeRequest(
  sectionCodeParam: unknown,
  query: Record<string, unknown>
): HomepageSectionProductsQuery {
  const code = validateOptionalCode(sectionCodeParam, 'section_code');
  if (!code) {
    throw new V1ApiError(422, 'VALIDATION_ERROR', 'section_code là bắt buộc.', [
      { field: 'section_code', message: 'Thiếu section_code.' },
    ]);
  }
  return {
    sectionCode: code,
    page: parsePositiveInt(query.page, 'page', 1, 1, 10000),
    limit: parsePositiveInt(query.limit, 'limit', 12, 1, 100),
    brandId: validateOptionalSafeId(query.brand_id, 'brand_id'),
    categoryId: validateOptionalSafeId(query.category_id, 'category_id'),
  };
}

export function validateHomepageBundleLimit(query: Record<string, unknown>): number | undefined {
  if (query.limit === undefined || query.limit === '') return undefined;
  return parsePositiveInt(query.limit, 'limit', 8, 1, 50);
}

export function validateUnifiedProductsRequest(query: Record<string, unknown>): UnifiedProductsQuery {
  const minPrice = parseOptionalNonNegativeNumber(query.min_price, 'min_price');
  const maxPrice = parseOptionalNonNegativeNumber(query.max_price, 'max_price');
  assertPriceRange(minPrice, maxPrice);
  const includeDescendants = parseOptionalBoolean(query.include_descendants, 'include_descendants');
  const cursorRaw = firstScalar(query.cursor)?.trim();
  if (cursorRaw && (!/^[a-zA-Z0-9_=-]{1,180}$/.test(cursorRaw) || SQL_INJECTION_SIGNAL_RE.test(cursorRaw))) {
    throw new V1ApiError(422, 'VALIDATION_ERROR', 'Tham số cursor không hợp lệ.', [
      { field: 'cursor', message: 'cursor không đúng định dạng.' },
    ]);
  }

  return {
    brandId: validateOptionalSafeId(query.brand_id, 'brand_id'),
    categoryId: validateOptionalSafeId(query.category_id, 'category_id'),
    includeDescendants: includeDescendants ?? true,
    sectionId: validateOptionalSafeId(query.section_id, 'section_id'),
    sectionCode: validateOptionalCode(query.section_code, 'section_code'),
    keyword: parseOptionalKeyword(query.keyword),
    minPrice,
    maxPrice,
    inStock: parseOptionalBoolean(query.in_stock, 'in_stock'),
    page: parsePositiveInt(query.page, 'page', 1, 1, 10000),
    limit: parsePositiveInt(query.limit, 'limit', 20, 1, 100),
    cursor: cursorRaw || undefined,
    sortBy: parseSortBy(query.sort_by, 'sales_count'),
    sortOrder: parseSortOrder(query.sort_order, 'desc'),
  };
}

export function validateAdminSectionProductsRequest(
  sectionIdParam: unknown,
  query: Record<string, unknown>
): AdminSectionProductsQuery {
  const sortRaw = firstScalar(query.sort_by)?.trim() || 'position';
  if (!(ADMIN_SECTION_SORT_WHITELIST as ReadonlySet<string>).has(sortRaw)) {
    throw new V1ApiError(
      422,
      'VALIDATION_ERROR',
      `Tham số sort_by "${sortRaw}" không hợp lệ cho API quản trị section.`,
      [
        {
          field: 'sort_by',
          message: `Cho phép: ${Array.from(ADMIN_SECTION_SORT_WHITELIST).join(', ')}.`,
        },
      ]
    );
  }

  return {
    sectionId: validateSafeIdOrSlug(sectionIdParam, 'section_id'),
    status: parseOptionalStatus(query.status, 'status'),
    scheduleStatus: parseOptionalScheduleStatus(query.schedule_status),
    productStatus: parseOptionalStatus(query.product_status, 'product_status'),
    keyword: parseOptionalKeyword(query.keyword),
    brandId: validateOptionalSafeId(query.brand_id, 'brand_id'),
    categoryId: validateOptionalSafeId(query.category_id, 'category_id'),
    sortBy: sortRaw as AdminSectionProductsQuery['sortBy'],
    sortOrder: parseSortOrder(query.sort_order, sortRaw === 'position' ? 'asc' : 'desc'),
    page: parsePositiveInt(query.page, 'page', 1, 1, 10000),
    limit: parsePositiveInt(query.limit, 'limit', 50, 1, 100),
  };
}
