/**
 * @file src/data/liveCatalog.ts
 * @description Đồng bộ toàn bộ dữ liệu từ trang Quản trị Admin qua API `/api/public/catalog`
 * (sản phẩm, danh mục, thương hiệu, banner, bài viết, video review, khối nội dung và cài đặt cửa hàng)
 * để mọi thay đổi trong Admin cập nhật tức thì sang giao diện bán hàng Storefront.
 */

import { useEffect, useState } from 'react';
import { Product } from '../types/store';
import { STORE_PRODUCTS } from './products';

export interface PublicSeoFields {
  seoTitle?: string;
  metaDescription?: string;
  focusKeywords?: string[];
  ogImage?: string;
}

export interface PublicCategoryNode {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  level: number;
  sortOrder?: number;
  imageUrl?: string;
  bannerUrl?: string;
  description?: string;
  attributeFilters?: string[];
  seo?: PublicSeoFields;
}

export interface PublicBrandItem {
  id: string;
  name: string;
  slug: string;
  manufacturer: string;
  origin: string;
  description: string;
  logoUrl?: string;
  bannerUrl?: string;
  recommendedProductIds?: string[];
  collections?: string[];
  productGroups?: string[];
  isFeatured: boolean;
  sortOrder: number;
  seo?: PublicSeoFields;
}

export interface PublicMerchandisingZone {
  id: string;
  key: string;
  title: string;
  subtitle?: string;
  scope: 'homepage' | 'brand' | 'category' | 'campaign';
  targetBrandSlug?: string;
  targetCategoryId?: string;
  mode: 'manual' | 'auto' | 'hybrid';
  autoRule?:
    | 'bestseller'
    | 'newest'
    | 'discounted'
    | 'top_rated'
    | 'featured'
    | 'brand'
    | 'category';
  maxItems: number;
  sortOrder: number;
  isEnabled: boolean;
  startAt?: string;
  endAt?: string;
  productIds: string[];
}

export interface PublicProductsPageResponse {
  items: Product[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  facets: {
    brands: string[];
    powerSources: string[];
    specs?: {
      label: string;
      values: { value: string; count: number }[];
    }[];
    minPrice: number;
    maxPrice: number;
  };
}

export interface PublicBannerItem {
  id: string;
  title: string;
  eyebrow: string;
  subtitle: string;
  imageUrl: string;
  mobileImageUrl?: string;
  linkUrl: string;
  actionLabel: string;
  position: 'hero' | 'sub_banner' | 'category_banner' | 'popup';
  targetCategoryId?: string;
  sortOrder: number;
  startAt?: string;
  endAt?: string;
}

export interface PublicArticleItem {
  id: string;
  title: string;
  slug: string;
  category: 'guide' | 'news';
  tag: string;
  readTime: string;
  summary: string;
  content: string[];
  thumbnailUrl?: string;
  authorName: string;
  relatedProductId?: string;
  relatedProductIds?: string[];
  relatedBrandSlugs?: string[];
  relatedCategoryIds?: string[];
  relatedArticleIds?: string[];
  keywords?: string[];
  publishedAt: string;
  sortOrder: number;
}

export interface PublicVideoReviewItem {
  id: string;
  title: string;
  platform: 'tiktok' | 'youtube' | 'facebook';
  reviewer: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  duration: string;
  viewsLabel: string;
  likesLabel: string;
  productId?: string;
  productName?: string;
  highlights: string[];
  sortOrder: number;
}

export interface PublicContentBlockItem {
  id: string;
  type: string;
  title: string;
  position: string;
  sortOrder: number;
  summary: string;
  bodyText: string;
  linkUrl?: string;
  imageUrl?: string;
  ctaLabel?: string;
  startAt?: string;
  endAt?: string;
}

export interface PublicStoreSettings {
  storeName?: string;
  tagline?: string;
  logoUrl?: string;
  address?: string;
  phone?: string;
  email?: string;
  hotline?: string;
  socialFacebook?: string;
  socialZalo?: string;
  socialTiktok?: string;
  socialYoutube?: string;
  freeShippingThreshold?: number;
  defaultShippingFee?: number;
  warrantyPolicySummary?: string;
  returnPolicyDays?: number;
  maintenanceMode?: boolean;
}

export interface CatalogSnapshot {
  products: Product[];
  categories: PublicCategoryNode[];
  brands: PublicBrandItem[];
  merchandisingZones: PublicMerchandisingZone[];
  banners: PublicBannerItem[];
  articles: PublicArticleItem[];
  videoReviews: PublicVideoReviewItem[];
  contentBlocks: PublicContentBlockItem[];
  settings: PublicStoreSettings | null;
  syncedAt: string;
  version: number;
  loaded: boolean;
}

const CATALOG_SYNC_CHANNEL = 'gpa-catalog-sync';
const CATALOG_SYNC_STORAGE_KEY = 'gpa_catalog_updated_at';

let currentSnapshot: CatalogSnapshot = {
  products: STORE_PRODUCTS,
  categories: [],
  brands: [],
  merchandisingZones: [],
  banners: [],
  articles: [],
  videoReviews: [],
  contentBlocks: [],
  settings: null,
  syncedAt: '',
  version: 0,
  loaded: false,
};

const listeners = new Set<() => void>();
let inFlightPromise: Promise<void> | null = null;
let lastFetchedAt = 0;
let activeRequestToken = 0;
let syncBridgeBound = false;

function emitChange(): void {
  listeners.forEach((listener) => listener());
}

function getLatestAdminMutationTs(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(CATALOG_SYNC_STORAGE_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

function ensureCrossTabSyncBridge(): void {
  if (syncBridgeBound || typeof window === 'undefined') return;
  syncBridgeBound = true;

  try {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel(CATALOG_SYNC_CHANNEL);
      channel.addEventListener('message', () => {
        void refreshPublicCatalog(true);
      });
    }
  } catch {
    // Bỏ qua nếu môi trường không hỗ trợ BroadcastChannel
  }

  window.addEventListener('storage', (event) => {
    if (event.key === CATALOG_SYNC_STORAGE_KEY) {
      void refreshPublicCatalog(true);
    }
  });
}

export function getLiveProducts(): Product[] {
  return currentSnapshot.products;
}

export function getLiveCategories(): PublicCategoryNode[] {
  return currentSnapshot.categories;
}

export function getLiveBrands(): PublicBrandItem[] {
  return currentSnapshot.brands;
}

export function getLiveMerchandisingZones(): PublicMerchandisingZone[] {
  return currentSnapshot.merchandisingZones;
}

export function getLiveBanners(): PublicBannerItem[] {
  return currentSnapshot.banners;
}

export function getLiveArticles(): PublicArticleItem[] {
  return currentSnapshot.articles;
}

export function getLiveVideoReviews(): PublicVideoReviewItem[] {
  return currentSnapshot.videoReviews;
}

export function getLiveContentBlocks(): PublicContentBlockItem[] {
  return currentSnapshot.contentBlocks;
}

export function getLiveSettings(): PublicStoreSettings | null {
  return currentSnapshot.settings;
}

export function isLiveCatalogLoaded(): boolean {
  return currentSnapshot.loaded;
}

export function isZoneScheduleActive(
  zone: Pick<PublicMerchandisingZone, 'isEnabled' | 'startAt' | 'endAt'>,
  nowMs = Date.now()
): boolean {
  if (!zone.isEnabled) return false;
  if (zone.startAt) {
    const startMs = new Date(zone.startAt).getTime();
    if (!Number.isNaN(startMs) && nowMs < startMs) return false;
  }
  if (zone.endAt) {
    const endMs = new Date(zone.endAt).getTime();
    if (!Number.isNaN(endMs) && nowMs > endMs) return false;
  }
  return true;
}

export function resolveZoneProducts(
  zoneKeyOrId: string,
  snapshot: Pick<CatalogSnapshot, 'merchandisingZones' | 'products'> = currentSnapshot
): Product[] {
  const zone = snapshot.merchandisingZones.find(
    (z) => z.key === zoneKeyOrId || z.id === zoneKeyOrId
  );
  if (!zone || !isZoneScheduleActive(zone)) return [];
  const productById = new Map(snapshot.products.map((p) => [p.id, p]));
  return zone.productIds
    .map((id) => productById.get(id))
    .filter((p): p is Product => Boolean(p));
}

export async function fetchPublicProductsPage(params: {
  q?: string;
  category?: string;
  subCategory?: string;
  brand?: string;
  powerSource?: string;
  zone?: string;
  spec?: string;
  deal?: boolean;
  combo?: boolean;
  inStock?: boolean;
  onSale?: boolean;
  minRating?: number;
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
  page?: number;
  limit?: number;
}): Promise<PublicProductsPageResponse | null> {
  if (typeof window === 'undefined') return null;
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.category) search.set('category', params.category);
  if (params.subCategory) search.set('subCategory', params.subCategory);
  if (params.brand) search.set('brand', params.brand);
  if (params.powerSource) search.set('powerSource', params.powerSource);
  if (params.zone) search.set('zone', params.zone);
  if (params.spec) search.set('spec', params.spec);
  if (params.deal) search.set('deal', 'true');
  if (params.combo) search.set('combo', 'true');
  if (params.inStock) search.set('inStock', 'true');
  if (params.onSale) search.set('onSale', 'true');
  if (params.minRating && params.minRating > 0) search.set('minRating', String(params.minRating));
  if (params.minPrice && params.minPrice > 0) search.set('minPrice', String(params.minPrice));
  if (params.maxPrice && params.maxPrice > 0) search.set('maxPrice', String(params.maxPrice));
  if (params.sort) search.set('sort', params.sort);
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));

  try {
    const response = await fetch(`/api/public/products?${search.toString()}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    return (await response.json()) as PublicProductsPageResponse;
  } catch {
    return null;
  }
}

export async function refreshPublicCatalog(force = false): Promise<void> {
  if (typeof window === 'undefined') return;
  if (inFlightPromise && !force) return inFlightPromise;

  const requestToken = ++activeRequestToken;
  const task = (async () => {
    try {
      const response = await fetch('/api/public/catalog', {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return;
      const data = (await response.json()) as {
        syncedAt?: string;
        products?: Product[];
        categories?: PublicCategoryNode[];
        brands?: PublicBrandItem[];
        merchandisingZones?: PublicMerchandisingZone[];
        banners?: PublicBannerItem[];
        articles?: PublicArticleItem[];
        videoReviews?: PublicVideoReviewItem[];
        contentBlocks?: PublicContentBlockItem[];
        settings?: PublicStoreSettings;
      };

      const nextProducts = Array.isArray(data.products)
        ? data.products
        : currentSnapshot.products;
      const nextCategories = Array.isArray(data.categories)
        ? data.categories
        : currentSnapshot.categories;
      const nextBrands = Array.isArray(data.brands)
        ? data.brands
        : currentSnapshot.brands;
      const nextZones = Array.isArray(data.merchandisingZones)
        ? data.merchandisingZones
        : currentSnapshot.merchandisingZones;
      const nextBanners = Array.isArray(data.banners)
        ? data.banners
        : currentSnapshot.banners;
      const nextArticles = Array.isArray(data.articles)
        ? data.articles
        : currentSnapshot.articles;
      const nextVideoReviews = Array.isArray(data.videoReviews)
        ? data.videoReviews
        : currentSnapshot.videoReviews;
      const nextContentBlocks = Array.isArray(data.contentBlocks)
        ? data.contentBlocks
        : currentSnapshot.contentBlocks;
      const nextSettings = data.settings ?? currentSnapshot.settings;

      lastFetchedAt = Date.now();
      currentSnapshot = {
        products: nextProducts,
        categories: nextCategories,
        brands: nextBrands,
        merchandisingZones: nextZones,
        banners: nextBanners,
        articles: nextArticles,
        videoReviews: nextVideoReviews,
        contentBlocks: nextContentBlocks,
        settings: nextSettings,
        syncedAt: data.syncedAt ?? new Date().toISOString(),
        version: currentSnapshot.version + 1,
        loaded: true,
      };
      emitChange();
    } catch {
      // Giữ nguyên dữ liệu dự phòng nếu chưa kết nối được API
    } finally {
      if (activeRequestToken === requestToken) {
        inFlightPromise = null;
      }
    }
  })();

  inFlightPromise = task;
  return task;
}

export function useLiveCatalog(): CatalogSnapshot {
  const [snapshot, setSnapshot] = useState<CatalogSnapshot>(() => currentSnapshot);

  useEffect(() => {
    ensureCrossTabSyncBridge();
    const handleUpdate = () => {
      setSnapshot(currentSnapshot);
    };
    listeners.add(handleUpdate);
    setSnapshot(currentSnapshot);

    const latestMutationTs = getLatestAdminMutationTs();
    if (!currentSnapshot.loaded || latestMutationTs > lastFetchedAt) {
      void refreshPublicCatalog(latestMutationTs > lastFetchedAt);
    }

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const mutationTs = getLatestAdminMutationTs();
      if (mutationTs > lastFetchedAt || Date.now() - lastFetchedAt > 1500) {
        void refreshPublicCatalog(mutationTs > lastFetchedAt);
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      listeners.delete(handleUpdate);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, []);

  return snapshot;
}
