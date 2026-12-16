/**
 * @file server/v1/services/productQueryService.ts
 * @description Unified product search & multi-filter service (`GET /api/v1/products`) supporting brand, category tree, section, price, stock, and cursor pagination.
 */

import { CACHE_TTL, productCacheService } from '../cache/productCacheService';
import { type QueryInstrumentation, v1Repository } from '../repositories/v1Repository';
import type { ProductListDTO, UnifiedProductsQuery, V1PaginationMeta } from '../types/v1';
import { buildPaginationMeta, V1ApiError } from '../utils/response';
import { categoryTreeService } from './categoryTreeService';

export class ProductQueryService {
  public async queryProducts(query: UnifiedProductsQuery): Promise<{
    data: { products: ProductListDTO[] };
    meta: V1PaginationMeta;
  }> {
    const tracker: QueryInstrumentation = { queryCount: 0 };

    const filterHash = productCacheService.buildFilterHash({
      brand_id: query.brandId,
      category_id: query.categoryId,
      include_descendants: query.includeDescendants,
      section_id: query.sectionId,
      section_code: query.sectionCode,
      keyword: query.keyword,
      min_price: query.minPrice,
      max_price: query.maxPrice,
      in_stock: query.inStock,
      page: query.page,
      limit: query.limit,
      cursor: query.cursor,
      sort_by: query.sortBy,
      sort_order: query.sortOrder,
    });
    const cacheKey = `gpa:products:query:${filterHash}`;
    const cached = await productCacheService.getJson<{
      data: { products: ProductListDTO[] };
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
        const resolved = await categoryTreeService.getDescendantIds(
          query.categoryId,
          query.includeDescendants,
          tracker
        );
        categoryIds = resolved.categoryIds;
      } catch (err) {
        if (err instanceof V1ApiError && err.errorCode === 'CATEGORY_NOT_FOUND') {
          return {
            data: { products: [] },
            meta: buildPaginationMeta(query.page, query.limit, 0, {
              next_cursor: null,
              cache_hit: false,
              query_count: tracker.queryCount,
            }),
          };
        }
        throw err;
      }
    }

    const result = await v1Repository.queryProducts(
      {
        brandIdOrSlug: query.brandId,
        categoryIds,
        sectionId: query.sectionId,
        sectionCode: query.sectionCode,
        onlyActiveProduct: true,
        minPrice: query.minPrice,
        maxPrice: query.maxPrice,
        inStock: query.inStock,
        keyword: query.keyword,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
        page: query.page,
        limit: query.limit,
        cursor: query.cursor,
      },
      tracker
    );

    const payload = {
      data: { products: result.items },
      meta: buildPaginationMeta(query.page, query.limit, result.total, {
        next_cursor: result.nextCursor,
        cache_hit: false,
        query_count: tracker.queryCount,
      }),
    };

    const ttl = query.sectionId || query.sectionCode ? CACHE_TTL.HOMEPAGE_SECTION : CACHE_TTL.CATEGORY_PRODUCTS;
    await productCacheService.setJson(cacheKey, payload, ttl);

    return payload;
  }
}

export const productQueryService = new ProductQueryService();
