/**
 * @file server/v1/services/categoryTreeService.ts
 * @description Category hierarchy resolution (MySQL 8 Recursive CTE + Redis tree cache) and category product listing service.
 */

import type { AdminCategory } from '../../../admin_page/types/admin';
import { toSlug } from '../../../admin_page/utils/formatters';
import { CACHE_TTL, productCacheService } from '../cache/productCacheService';
import { mapCategoryToSummaryDto } from '../mappers/productDtoMapper';
import { type QueryInstrumentation, v1Repository } from '../repositories/v1Repository';
import type { CategoryProductsQuery, CategorySummaryDTO, ProductListDTO, V1PaginationMeta } from '../types/v1';
import { buildPaginationMeta, V1ApiError } from '../utils/response';

export interface CategoryProductsResponseData {
  category: CategorySummaryDTO;
  products: ProductListDTO[];
}

export class CategoryTreeService {
  public async getCachedCategoryTree(tracker?: QueryInstrumentation): Promise<AdminCategory[]> {
    const cacheKey = productCacheService.categoryTreeKey();
    const cached = await productCacheService.getJson<AdminCategory[]>(cacheKey);
    if (cached) {
      return cached;
    }
    const categories = await v1Repository.getAllCategoriesFlat(tracker);
    await productCacheService.setJson(cacheKey, categories, CACHE_TTL.CATEGORY_TREE);
    return categories;
  }

  public async resolveCategoryNode(
    categoryIdOrSlug: string,
    tracker?: QueryInstrumentation
  ): Promise<AdminCategory> {
    const categories = await this.getCachedCategoryTree(tracker);
    const token = categoryIdOrSlug.trim();
    const slugToken = toSlug(token);
    const matched = categories.find(
      (c) => c.id === token || c.slug.toLowerCase() === token.toLowerCase() || toSlug(c.slug) === slugToken
    );
    if (!matched) {
      throw new V1ApiError(404, 'CATEGORY_NOT_FOUND', `Không tìm thấy danh mục "${categoryIdOrSlug}".`);
    }
    return matched;
  }

  public async getDescendantIds(
    categoryIdOrSlug: string,
    includeDescendants: boolean,
    tracker?: QueryInstrumentation
  ): Promise<{ category: AdminCategory; categoryIds: string[] }> {
    const category = await this.resolveCategoryNode(categoryIdOrSlug, tracker);
    const categoryIds = await v1Repository.getCategoryAndDescendantIds(
      category.id,
      includeDescendants,
      tracker
    );
    return { category, categoryIds };
  }

  public async getCategoryProducts(query: CategoryProductsQuery): Promise<{
    data: CategoryProductsResponseData;
    meta: V1PaginationMeta & { include_descendants: boolean };
  }> {
    const tracker: QueryInstrumentation = { queryCount: 0 };
    const { category, categoryIds } = await this.getDescendantIds(
      query.categoryIdOrSlug,
      query.includeDescendants,
      tracker
    );

    const filterHash = productCacheService.buildFilterHash({
      include_descendants: query.includeDescendants,
      page: query.page,
      limit: query.limit,
      brand_id: query.brandId,
      min_price: query.minPrice,
      max_price: query.maxPrice,
      in_stock: query.inStock,
      keyword: query.keyword,
      sort_by: query.sortBy,
      sort_order: query.sortOrder,
    });
    const cacheKey = productCacheService.categoryProductsKey(category.id, filterHash);
    const cached = await productCacheService.getJson<{
      data: CategoryProductsResponseData;
      meta: V1PaginationMeta & { include_descendants: boolean };
    }>(cacheKey);

    if (cached) {
      return {
        data: cached.data,
        meta: { ...cached.meta, cache_hit: true, query_count: 0 },
      };
    }

    const result = await v1Repository.queryProducts(
      {
        categoryIds,
        brandIdOrSlug: query.brandId,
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

    const categoryDto = mapCategoryToSummaryDto(category);
    const data: CategoryProductsResponseData = {
      category: categoryDto,
      products: result.items,
    };
    const meta = {
      ...buildPaginationMeta(query.page, query.limit, result.total, {
        cache_hit: false,
        query_count: tracker.queryCount,
      }),
      include_descendants: query.includeDescendants,
    };

    await productCacheService.setJson(cacheKey, { data, meta }, CACHE_TTL.CATEGORY_PRODUCTS);
    return { data, meta };
  }
}

export const categoryTreeService = new CategoryTreeService();
