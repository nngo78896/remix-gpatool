/**
 * @file server/v1/cache/productCacheService.ts
 * @description Production cache layer supporting Redis (`ioredis` when REDIS_URL is configured)
 * with transparent in-memory TTL fallback, schedule-aware TTL clamping, and post-commit invalidation.
 */

import crypto from 'node:crypto';
import Redis from 'ioredis';
import { registerDbCacheInvalidator } from '../../repositories/storeRepository';

export const CACHE_TTL = {
  BRAND_PRODUCTS: 300, // 5 minutes
  CATEGORY_PRODUCTS: 300, // 5 minutes
  HOMEPAGE_SECTION: 60, // 1 minute
  HOMEPAGE_BUNDLE: 60, // 1 minute
  CATEGORY_TREE: 1800, // 30 minutes
} as const;

interface MemoryEntry {
  value: string;
  expiresAtMs: number;
}

class ProductCacheService {
  private redisClient: Redis | null = null;
  private redisAvailable = false;
  private readonly memoryStore = new Map<string, MemoryEntry>();
  private readonly MAX_MEMORY_ENTRIES = 600;
  private stats = { hits: 0, misses: 0, invalidations: 0 };

  constructor() {
    this.initRedisIfConfigured();
    registerDbCacheInvalidator(() => {
      void this.invalidateAllCatalogCaches();
    });
  }

  private initRedisIfConfigured(): void {
    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) return;
    try {
      const client = new Redis(redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        connectTimeout: 2000,
      });
      client.on('ready', () => {
        this.redisAvailable = true;
      });
      client.on('error', () => {
        this.redisAvailable = false;
      });
      client.on('end', () => {
        this.redisAvailable = false;
      });
      void client.connect().catch(() => {
        this.redisAvailable = false;
      });
      this.redisClient = client;
    } catch {
      this.redisAvailable = false;
      this.redisClient = null;
    }
  }

  public isRedisConnected(): boolean {
    return Boolean(this.redisClient && this.redisAvailable);
  }

  public buildFilterHash(filterObj: Record<string, unknown>): string {
    const normalizedEntries = Object.entries(filterObj)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .sort(([a], [b]) => a.localeCompare(b));
    const json = JSON.stringify(Object.fromEntries(normalizedEntries));
    return crypto.createHash('sha1').update(json).digest('hex').slice(0, 12);
  }

  public brandProductsKey(brandId: string, filterHash: string): string {
    return `gpa:brand:${brandId}:products:${filterHash}`;
  }

  public categoryProductsKey(categoryId: string, filterHash: string): string {
    return `gpa:category:${categoryId}:products:${filterHash}`;
  }

  public homepageSectionCodeKey(sectionCode: string, filterHash?: string): string {
    return filterHash
      ? `gpa:homepage:section:${sectionCode}:products:${filterHash}`
      : `gpa:homepage:section:${sectionCode}:products`;
  }

  public homepageSectionIdKey(sectionId: string, filterHash: string): string {
    return `gpa:homepage:section:id:${sectionId}:products:${filterHash}`;
  }

  public homepageAllSectionsKey(limitOverride?: number): string {
    return limitOverride !== undefined
      ? `gpa:homepage:all_sections:${limitOverride}`
      : 'gpa:homepage:all_sections';
  }

  public categoryTreeKey(): string {
    return 'gpa:category:tree';
  }

  /**
   * Computes a TTL clamped so that the cached response automatically expires before the
   * earliest upcoming `start_at` or `end_at` schedule boundary.
   */
  public computeScheduleAwareTtlSeconds(
    baseTtlSeconds: number,
    scheduleTimestamps: (string | null | undefined)[],
    nowMs = Date.now()
  ): number {
    let minSeconds = Math.max(1, Math.floor(baseTtlSeconds));
    for (const ts of scheduleTimestamps) {
      if (!ts) continue;
      const ms = new Date(ts).getTime();
      if (Number.isNaN(ms)) continue;
      if (ms > nowMs) {
        const diffSeconds = Math.ceil((ms - nowMs) / 1000);
        if (diffSeconds < minSeconds) {
          minSeconds = Math.max(1, diffSeconds);
        }
      }
    }
    return minSeconds;
  }

  public async getJson<T>(key: string): Promise<T | null> {
    if (this.redisClient && this.redisAvailable) {
      try {
        const raw = await this.redisClient.get(key);
        if (raw) {
          this.stats.hits += 1;
          return JSON.parse(raw) as T;
        }
      } catch {
        this.redisAvailable = false;
      }
    }

    const mem = this.memoryStore.get(key);
    if (mem) {
      if (Date.now() < mem.expiresAtMs) {
        this.stats.hits += 1;
        return JSON.parse(mem.value) as T;
      }
      this.memoryStore.delete(key);
    }
    this.stats.misses += 1;
    return null;
  }

  public async setJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    const ttl = Math.max(1, Math.floor(ttlSeconds));
    const serialized = JSON.stringify(value);

    if (this.memoryStore.size >= this.MAX_MEMORY_ENTRIES) {
      const oldestKey = this.memoryStore.keys().next().value;
      if (oldestKey) this.memoryStore.delete(oldestKey);
    }
    this.memoryStore.set(key, {
      value: serialized,
      expiresAtMs: Date.now() + ttl * 1000,
    });

    if (this.redisClient && this.redisAvailable) {
      try {
        await this.redisClient.set(key, serialized, 'EX', ttl);
      } catch {
        this.redisAvailable = false;
      }
    }
  }

  public async deleteByPattern(prefix: string): Promise<void> {
    for (const k of Array.from(this.memoryStore.keys())) {
      if (k.startsWith(prefix)) {
        this.memoryStore.delete(k);
      }
    }
    if (this.redisClient && this.redisAvailable) {
      try {
        let cursor = '0';
        do {
          const [nextCursor, keys] = await this.redisClient.scan(
            cursor,
            'MATCH',
            `${prefix}*`,
            'COUNT',
            100
          );
          cursor = nextCursor;
          if (keys.length > 0) {
            await this.redisClient.del(...keys);
          }
        } while (cursor !== '0');
      } catch {
        this.redisAvailable = false;
      }
    }
  }

  public async invalidateBrandProducts(brandId?: string): Promise<void> {
    this.stats.invalidations += 1;
    await this.deleteByPattern(brandId ? `gpa:brand:${brandId}:` : 'gpa:brand:');
  }

  public async invalidateCategoryTreeAndProducts(categoryId?: string): Promise<void> {
    this.stats.invalidations += 1;
    await this.deleteByPattern('gpa:category:tree');
    await this.deleteByPattern(categoryId ? `gpa:category:${categoryId}:` : 'gpa:category:');
  }

  public async invalidateHomepageCaches(): Promise<void> {
    this.stats.invalidations += 1;
    await this.deleteByPattern('gpa:homepage:');
  }

  public async invalidateAllCatalogCaches(): Promise<void> {
    this.stats.invalidations += 1;
    await this.deleteByPattern('gpa:');
  }

  public getStats(): { hits: number; misses: number; invalidations: number; entries: number } {
    return {
      ...this.stats,
      entries: this.memoryStore.size,
    };
  }

  public resetForTests(): void {
    this.memoryStore.clear();
    this.stats = { hits: 0, misses: 0, invalidations: 0 };
  }
}

export const productCacheService = new ProductCacheService();
