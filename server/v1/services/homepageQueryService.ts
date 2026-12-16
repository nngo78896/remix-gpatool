/**
 * @file server/v1/services/homepageQueryService.ts
 * @description Consolidated homepage sections endpoint (`GET /api/v1/homepage`) with zero N+1 queries and schedule-aware caching.
 */

import { CACHE_TTL, productCacheService } from '../cache/productCacheService';
import { type QueryInstrumentation, v1Repository } from '../repositories/v1Repository';
import type { HomepageSectionWithProductsDTO } from '../types/v1';

export class HomepageQueryService {
  public async getHomepageSections(limitOverride?: number): Promise<{
    data: { sections: HomepageSectionWithProductsDTO[] };
    meta: { total_sections: number; cache_hit: boolean; query_count: number };
  }> {
    const cacheKey = productCacheService.homepageAllSectionsKey(limitOverride);
    const cached = await productCacheService.getJson<{
      data: { sections: HomepageSectionWithProductsDTO[] };
      meta: { total_sections: number; cache_hit: boolean; query_count: number };
    }>(cacheKey);
    if (cached) {
      return {
        data: cached.data,
        meta: { ...cached.meta, cache_hit: true, query_count: 0 },
      };
    }

    const tracker: QueryInstrumentation = { queryCount: 0 };
    const result = await v1Repository.getHomepageBundle(limitOverride, tracker);

    const payload = {
      data: { sections: result.sections },
      meta: {
        total_sections: result.sections.length,
        cache_hit: false,
        query_count: tracker.queryCount,
      },
    };

    const ttl = productCacheService.computeScheduleAwareTtlSeconds(
      CACHE_TTL.HOMEPAGE_BUNDLE,
      result.scheduleTimestamps
    );
    await productCacheService.setJson(cacheKey, payload, ttl);

    return payload;
  }
}

export const homepageQueryService = new HomepageQueryService();
