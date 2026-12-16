/**
 * @file server/v1/services/homepagePlacementService.ts
 * @description Service handling homepage section public endpoints (by ID & by Code) and Admin section audit API.
 */

import { CACHE_TTL, productCacheService } from '../cache/productCacheService';
import { type QueryInstrumentation, v1Repository } from '../repositories/v1Repository';
import type {
  AdminSectionProductsQuery,
  HomepageSectionDTO,
  HomepageSectionProductsQuery,
  PlacementDTO,
  ProductListDTO,
  V1PaginationMeta,
} from '../types/v1';
import { buildPaginationMeta, V1ApiError } from '../utils/response';
import { categoryTreeService } from './categoryTreeService';

export interface HomepageSectionResponseData {
  section: HomepageSectionDTO;
  products: ProductListDTO[];
}

export interface AdminSectionPlacementItemDTO {
  product: ProductListDTO;
  placement: PlacementDTO;
}

export class HomepagePlacementService {
  public async getPublicSectionProducts(query: HomepageSectionProductsQuery): Promise<{
    data: HomepageSectionResponseData;
    meta: V1PaginationMeta;
  }> {
    const tracker: QueryInstrumentation = { queryCount: 0 };
    const zone = await v1Repository.findSectionByIdOrCode(
      { sectionId: query.sectionId, sectionCode: query.sectionCode },
      tracker
    );
    if (!zone) {
      const target = query.sectionCode ?? query.sectionId ?? '';
      throw new V1ApiError(404, 'SECTION_NOT_FOUND', `Không tìm thấy khu vực trưng bày "${target}".`);
    }

    const sectionDto = v1Repository.mapZoneToSectionDto(zone);
    const isDefaultCodeLookup =
      Boolean(query.sectionCode) &&
      query.page === 1 &&
      query.limit === 12 &&
      !query.brandId &&
      !query.categoryId;

    const filterHash = productCacheService.buildFilterHash({
      page: query.page,
      limit: query.limit,
      brand_id: query.brandId,
      category_id: query.categoryId,
    });
    const cacheKey = isDefaultCodeLookup
      ? productCacheService.homepageSectionCodeKey(sectionDto.code)
      : query.sectionCode
        ? productCacheService.homepageSectionCodeKey(sectionDto.code, filterHash)
        : productCacheService.homepageSectionIdKey(zone.id, filterHash);

    const cached = await productCacheService.getJson<{
      data: HomepageSectionResponseData;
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
          categoryIds = [query.categoryId];
        } else {
          throw err;
        }
      }
    }

    const result = await v1Repository.getPublicSectionProducts(
      zone,
      {
        brandId: query.brandId,
        categoryIds,
        page: query.page,
        limit: query.limit,
      },
      tracker
    );

    const data: HomepageSectionResponseData = {
      section: result.section,
      products: result.items,
    };
    const meta = buildPaginationMeta(query.page, query.limit, result.total, {
      cache_hit: false,
      query_count: tracker.queryCount,
    });

    const ttl = productCacheService.computeScheduleAwareTtlSeconds(
      CACHE_TTL.HOMEPAGE_SECTION,
      result.scheduleTimestamps
    );
    await productCacheService.setJson(cacheKey, { data, meta }, ttl);

    return { data, meta };
  }

  public async getAdminSectionProducts(query: AdminSectionProductsQuery): Promise<{
    data: {
      section: HomepageSectionDTO;
      items: AdminSectionPlacementItemDTO[];
    };
    meta: V1PaginationMeta;
  }> {
    const tracker: QueryInstrumentation = { queryCount: 0 };

    let categoryIds: string[] | undefined;
    if (query.categoryId) {
      try {
        const resolved = await categoryTreeService.getDescendantIds(query.categoryId, true, tracker);
        categoryIds = resolved.categoryIds;
      } catch (err) {
        if (err instanceof V1ApiError && err.errorCode === 'CATEGORY_NOT_FOUND') {
          categoryIds = [query.categoryId];
        } else {
          throw err;
        }
      }
    }

    const result = await v1Repository.getAdminSectionProducts(query, categoryIds, tracker);
    if (!result) {
      throw new V1ApiError(
        404,
        'SECTION_NOT_FOUND',
        `Không tìm thấy khu vực trưng bày "${query.sectionId}".`
      );
    }

    return {
      data: {
        section: result.section,
        items: result.items,
      },
      meta: buildPaginationMeta(query.page, query.limit, result.total, {
        cache_hit: false,
        query_count: tracker.queryCount,
      }),
    };
  }
}

export const homepagePlacementService = new HomepagePlacementService();
