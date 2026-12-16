/**
 * @file src/services/apiClient.ts
 * @description Unified TypeScript REST client for Storefront public endpoints (/api/*).
 */

import type { PublicPromotionsPayload } from '../types/promotions';

export class StoreApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'StoreApiError';
    this.status = status;
  }
}

export interface AdvisorCatalogItem {
  id: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  powerSource: string;
  keySpecs: string;
}

export interface TechnicalAdvisorResponse {
  summary: string;
  technicalReasons: string[];
  safetyNotes: string[];
  recommendedIds: string[];
}

export interface PublicSeoOverridePayload {
  seoTitle?: string;
  metaDescription?: string;
  focusKeywords?: string[];
  canonicalUrl?: string;
  metaRobots?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
}

export interface PublicSeoApiPayload {
  siteName?: string;
  defaultDescription?: string;
  defaultOgImage?: string;
  twitterHandle?: string;
  savedKeywords?: string[];
  productsBySlug?: Record<string, PublicSeoOverridePayload>;
  categoriesBySlug?: Record<string, PublicSeoOverridePayload>;
  brandsBySlug?: Record<string, PublicSeoOverridePayload>;
  articlesBySlug?: Record<string, PublicSeoOverridePayload>;
}

export async function storeFetch<T>(
  endpoint: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    signal?: AbortSignal;
    cache?: RequestCache;
  } = {}
): Promise<T> {
  const path = endpoint.startsWith('/api') ? endpoint : `/api${endpoint}`;
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    credentials: 'include',
    cache: options.cache,
    signal: options.signal,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!response.ok) {
    const msg =
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Lỗi máy chủ (${response.status})`;
    throw new StoreApiError(msg, response.status);
  }

  return data as T;
}

export async function fetchPublicPromotions(
  signal?: AbortSignal
): Promise<PublicPromotionsPayload> {
  return storeFetch<PublicPromotionsPayload>('/public/promotions', {
    cache: 'no-store',
    signal,
  });
}

export async function fetchPublicSeo(signal?: AbortSignal): Promise<PublicSeoApiPayload> {
  return storeFetch<PublicSeoApiPayload>('/public/seo', { signal });
}

export async function requestTechnicalAdvice(payload: {
  query: string;
  userLevel: 'beginner' | 'diy' | 'pro';
  catalog: AdvisorCatalogItem[];
}): Promise<TechnicalAdvisorResponse> {
  return storeFetch<TechnicalAdvisorResponse>('/advisor', {
    method: 'POST',
    body: payload,
  });
}
