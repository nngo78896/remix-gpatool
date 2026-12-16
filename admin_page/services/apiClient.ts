/**
 * @file admin_page/services/apiClient.ts
 * @description Unified REST client for `/api/admin/*` supporting HttpOnly session cookies,
 * CSRF headers (`X-Requested-With`), and in-memory Bearer token fallback.
 */

let inMemoryAuthToken: string | null = null;

export function setAdminAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAdminAuthToken(): string | null {
  return inMemoryAuthToken;
}

export class ApiRequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const CATALOG_SYNC_CHANNEL = 'gpa-catalog-sync';
const CATALOG_SYNC_STORAGE_KEY = 'gpa_catalog_updated_at';

function broadcastCatalogSync(): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  try {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel(CATALOG_SYNC_CHANNEL);
      channel.postMessage({ type: 'updated', at: now });
      channel.close();
    }
  } catch {
    // Bỏ qua nếu trình duyệt không hỗ trợ BroadcastChannel
  }
  try {
    window.localStorage.setItem(CATALOG_SYNC_STORAGE_KEY, String(now));
  } catch {
    // Bỏ qua nếu localStorage bị giới hạn
  }
}

export async function adminFetch<T>(
  endpoint: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
  } = {}
): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }

  const response = await fetch(`/api/admin${endpoint}`, {
    method,
    headers,
    credentials: 'include',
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
    throw new ApiRequestError(msg, response.status);
  }

  if (method !== 'GET') {
    broadcastCatalogSync();
  }

  return data as T;
}

export async function adminV1Fetch<T, M = Record<string, unknown>>(
  endpoint: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
  } = {}
): Promise<{ data: T; meta: M }> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }

  const response = await fetch(`/api/v1${endpoint}`, {
    method,
    headers,
    credentials: 'include',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    parsed = {};
  }

  if (!response.ok || parsed.success === false) {
    const msg =
      typeof parsed.message === 'string'
        ? parsed.message
        : typeof parsed.error === 'string'
          ? parsed.error
          : `Lỗi API v1 (${response.status})`;
    throw new ApiRequestError(msg, response.status);
  }

  return {
    data: parsed.data as T,
    meta: (parsed.meta ?? {}) as M,
  };
}
