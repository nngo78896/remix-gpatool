/**
 * @file api/public/[slug].ts
 * @description Vercel Serverless Function for /api/public/seo and /api/public/promotions
 */

import {
  handlePublicCatalog,
  handlePublicPromotions,
  handlePublicSeo,
} from '../../server/services/publicService';
import type { ApiRequest, ApiResponse } from '../../server/types/http';
import { sendJson } from '../../server/utils/http';

function resolvePublicSlug(req: ApiRequest): string {
  const raw = req.query?.slug;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.trim().toLowerCase();
  }
  if (Array.isArray(raw) && raw.length > 0 && raw[0]) {
    return String(raw[0]).trim().toLowerCase();
  }
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;
  const parts = pathname.split('/').filter(Boolean);
  return (parts[parts.length - 1] || '').toLowerCase();
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Phương thức không được hỗ trợ. Vui lòng sử dụng GET.' });
    return;
  }

  const slug = resolvePublicSlug(req);
  if (slug === 'seo') {
    await handlePublicSeo(req, res);
    return;
  }
  if (slug === 'promotions') {
    await handlePublicPromotions(req, res);
    return;
  }
  if (slug === 'catalog') {
    await handlePublicCatalog(req, res);
    return;
  }

  sendJson(res, 404, { error: 'Public API endpoint không tồn tại.' });
}
