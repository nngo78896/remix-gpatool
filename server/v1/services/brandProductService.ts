/**
 * @file server/v1/services/brandProductService.ts
 * @description Service handling `GET /api/v1/brands/:brand_id/products` with caching, validation, and zero duplicates.
 */

import { CACHE_TTL, productCacheService } from '../cache/productCacheService';
import { type QueryInstrumentation, v1Repository } from '../repositories/v1Repository';
import type { BrandProductsQuery, BrandSummaryDTO, ProductListDTO, V1PaginationMeta } from '../types/v1';
import { buildPaginationMeta, V1ApiError } from '../utils/response';
import { categoryTreeService } from './categoryTreeService';

export interface BrandProductsResponseData {
  brand: BrandSummaryDTO;
  products: ProductListDTO[];
}

export class BrandProductService {
  public async getBrandProducts(query: BrandProductsQuery): Promise<{
    data: BrandProductsResponseData;
    meta: V1PaginationMeta;
  }> {
    const tracker: QueryInstrumentation = { queryCount: 0 };
    const brand = await v1Repository.findBrand(query.brandIdOrSlug, tracker);
    if (!brand) {
      throw new V1ApiError(404, 'BRAND_NOT_FOUND', `Không tìm thấy thương hiệu "${query.brandIdOrSlug}".`);
    }

    const filterHash = productCacheService.buildFilterHash({
      page: query.page,
      limit: query.limit,
      category_id: query.categoryId,
      status: 'active',
      min_price: query.minPrice,
      max_price: query.maxPrice,
      in_stock: query.inStock,
      keyword: query.keyword,
      sort_by: query.sortBy,
      sort_order: query.sortOrder,
    });
    const cacheKey = productCacheService.brandProductsKey(brand.id, filterHash);
    const cached = await productCacheService.getJson<{
      data: BrandProductsResponseData;
      meta: V1PaginationMeta;
    }>(cacheKey);
    if (cached) {
      return {
        data: cached.data,
        meta: { ...cached.meta, cache_hit: true, query_count: 0 },
      };
    }

    let categoryIds: string[] | undefined;
    if (query.categoryId) {
      try {
        const resolved = await categoryTreeService.getDescendantIds(query.categoryId, true, tracker);
        categoryIds = resolved.categoryIds;
      } catch (err) {
        if (err instanceof V1ApiError && err.errorCode === 'CATEGORY_NOT_FOUND') {
          const emptyData: BrandProductsResponseData = { brand, products: [] };
          const emptyMeta = buildPaginationMeta(query.page, query.limit, 0, {
            cache_hit: false,
            query_count: tracker.queryCount,
          });
          return { data: emptyData, meta: emptyMeta };
        }
        throw err;
      }
    }

    // Public API always enforces active products only
    const result = await v1Repository.queryProducts(
      {
        brandIdOrSlug: brand.slug,
        categoryIds,
        onlyActiveProduct: true,
        minPrice: query.minPrice,
        maxPrice: query.maxPrice,
        inStock: query.inStock,
        keyword: query.keyword,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
        page: query.page,
        limit: query.limit,
      },
      tracker
    );

    const data: BrandProductsResponseData = {
      brand,
      products: result.items,
    };
    const meta = buildPaginationMeta(query.page, query.limit, result.total, {
      cache_hit: false,
      query_count: tracker.queryCount,
    });

    await productCacheService.setJson(cacheKey, { data, meta }, CACHE_TTL.BRAND_PRODUCTS);
    return { data, meta };
  }
}

export const brandProductService = new BrandProductService();
