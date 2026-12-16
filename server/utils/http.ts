/**
 * @file server/utils/http.ts
 * @description Framework-agnostic HTTP helpers (cookies, JSON body parsing, query params, pagination)
 * shared between Vercel Serverless Functions and local Express server.
 */

import type { ApiRequest, ApiResponse } from '../types/http';

const MAX_JSON_BODY_BYTES = 5 * 1024 * 1024; // 5MB

export function parseCookies(req: ApiRequest): Record<string, string> {
  if (req.cookies && typeof req.cookies === 'object') {
    return req.cookies;
  }
  const header = req.headers.cookie;
  const result: Record<string, string> = {};
  if (!header || typeof header !== 'string') return result;

  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export async function readJsonBody<T = Record<string, unknown>>(req: ApiRequest): Promise<T> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body) as T;
      } catch {
        return {} as T;
      }
    }
    return req.body as T;
  }

  return new Promise<T>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    req.on('data', (chunk: Buffer | string) => {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
      totalBytes += buf.length;
      if (totalBytes > MAX_JSON_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({} as T);
        return;
      }
      try {
        resolve(JSON.parse(raw) as T);
      } catch {
        resolve({} as T);
      }
    });

    req.on('error', (err) => reject(err));
  });
}

export function getQueryParams(req: ApiRequest): URLSearchParams {
  const rawUrl = req.originalUrl || req.url || '/';
  const qIndex = rawUrl.indexOf('?');
  const params = new URLSearchParams(qIndex >= 0 ? rawUrl.slice(qIndex + 1) : '');

  if (req.query && typeof req.query === 'object') {
    for (const [k, v] of Object.entries(req.query)) {
      if (!params.has(k) && typeof v === 'string') {
        params.set(k, v);
      } else if (!params.has(k) && Array.isArray(v) && v.length > 0) {
        params.set(k, String(v[0]));
      }
    }
  }
  return params;
}

export function isHttpsRequest(req: ApiRequest): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.toLowerCase().includes('https')) {
    return true;
  }
  const encryptedSocket = req.socket as unknown as { encrypted?: boolean };
  if (encryptedSocket?.encrypted) {
    return true;
  }
  return process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
}

export function sendJson(
  res: ApiResponse,
  statusCode: number,
  payload: unknown,
  extraHeaders?: Record<string, string | string[]>
): void {
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      res.setHeader(key, value);
    }
  }
  if (!res.getHeader('Content-Type')) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

export function paginateList<T>(
  allItems: T[],
  pageRaw?: string | null,
  limitRaw?: string | null
): {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
} {
  const total = allItems.length;
  const pageParsed = pageRaw ? Number.parseInt(pageRaw, 10) : NaN;
  const limitParsed = limitRaw ? Number.parseInt(limitRaw, 10) : NaN;

  if (Number.isNaN(pageParsed) && Number.isNaN(limitParsed)) {
    return {
      items: allItems,
      pagination: {
        page: 1,
        limit: Math.max(total, 1),
        total,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      },
    };
  }

  const limit = Number.isNaN(limitParsed) ? 20 : Math.min(Math.max(limitParsed, 1), 200);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Number.isNaN(pageParsed) ? 1 : Math.min(Math.max(pageParsed, 1), totalPages);
  const offset = (page - 1) * limit;

  return {
    items: allItems.slice(offset, offset + limit),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };
}
