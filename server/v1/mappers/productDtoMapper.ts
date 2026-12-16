/**
 * @file server/v1/mappers/productDtoMapper.ts
 * @description Maps internal product, brand, category, and placement records to lean public & admin DTOs.
 */

import type {
  AdminBrand,
  AdminCategory,
  AdminProduct,
  MerchandisingPlacementItem,
} from '../../../admin_page/types/admin';
import { toSlug } from '../../../admin_page/utils/formatters';
import type {
  BrandSummaryDTO,
  CategorySummaryDTO,
  PlacementDTO,
  ProductListDTO,
} from '../types/v1';
import { computeScheduleStatus, formatUtcIso } from '../utils/response';

export function mapBrandToSummaryDto(brand: AdminBrand): BrandSummaryDTO {
  return {
    id: brand.id,
    name: brand.name,
    slug: brand.slug || toSlug(brand.name),
    logo_url: brand.logoUrl ?? null,
    origin: brand.origin || undefined,
    status: 'active',
  };
}

export function mapCategoryToSummaryDto(
  cat: AdminCategory,
  isPrimary?: boolean
): CategorySummaryDTO {
  return {
    id: cat.id,
    parent_id: cat.parentId ?? null,
    name: cat.name,
    slug: cat.slug,
    level: cat.level,
    image_url: cat.imageUrl ?? null,
    status: cat.isVisible ? 'active' : 'inactive',
    ...(isPrimary !== undefined ? { is_primary: isPrimary } : {}),
  };
}

export function mapPlacementToDto(
  sectionId: string,
  sectionCode: string,
  item: MerchandisingPlacementItem,
  placementRowId?: number | string,
  nowMs = Date.now()
): PlacementDTO {
  return {
    ...(placementRowId !== undefined ? { id: placementRowId } : {}),
    section_id: sectionId,
    section_code: sectionCode,
    position: item.sortOrder,
    status: item.isEnabled ? 'active' : 'inactive',
    schedule_status: computeScheduleStatus(item.startAt, item.endAt, nowMs),
    start_at: formatUtcIso(item.startAt),
    end_at: formatUtcIso(item.endAt),
  };
}

export function mapProductToListDto(
  product: AdminProduct,
  brandsBySlug: Map<string, AdminBrand>,
  categoriesById: Map<string, AdminCategory>,
  placement?: PlacementDTO
): ProductListDTO {
  const brandNames = Array.from(
    new Set([product.brand, ...(product.brands ?? [])].map((b) => b.trim()).filter(Boolean))
  );

  const mappedBrands: BrandSummaryDTO[] = brandNames.map((name) => {
    const slug = toSlug(name);
    const matched = brandsBySlug.get(slug);
    if (matched) return mapBrandToSummaryDto(matched);
    return {
      id: `brand-${slug}`,
      name,
      slug,
      logo_url: null,
      status: 'active',
    };
  });

  const primaryBrandSlug = toSlug(product.brand);
  const primaryBrand =
    mappedBrands.find((b) => b.slug === primaryBrandSlug) ?? mappedBrands[0] ?? null;

  const assignedCatIds = Array.from(
    new Set(
      [
        ...(Array.isArray(product.categoryIds) ? product.categoryIds : []),
        ...(product.primaryCategoryId ? [product.primaryCategoryId] : []),
      ].filter(Boolean)
    )
  );
  if (assignedCatIds.length === 0 && product.categoryId) {
    assignedCatIds.push(product.categoryId);
  }

  const primaryCatId =
    product.primaryCategoryId || assignedCatIds[0] || product.categoryId || null;

  const mappedCategories: CategorySummaryDTO[] = [];
  for (const catId of assignedCatIds) {
    const cat = categoriesById.get(catId);
    if (cat) {
      mappedCategories.push(mapCategoryToSummaryDto(cat, cat.id === primaryCatId));
    }
  }

  const primaryCategoryNode = primaryCatId ? categoriesById.get(primaryCatId) : undefined;
  const primaryCategoryDto = primaryCategoryNode
    ? mapCategoryToSummaryDto(primaryCategoryNode, true)
    : mappedCategories[0] ?? null;

  const effectiveSalePrice =
    typeof product.promoPrice === 'number' &&
    product.promoPrice > 0 &&
    product.promoPrice < product.price
      ? product.promoPrice
      : null;

  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    slug: product.slug,
    price: product.price,
    sale_price: effectiveSalePrice,
    image_url: product.imageUrl ?? null,
    status: product.isPublished ? 'active' : 'inactive',
    stock_quantity: product.stockQuantity,
    sales_count: product.salesCount,
    rating: product.rating,
    brand: primaryBrand,
    brands: mappedBrands,
    categories: mappedCategories,
    primary_category: primaryCategoryDto,
    ...(placement ? { placement } : {}),
  };
}
