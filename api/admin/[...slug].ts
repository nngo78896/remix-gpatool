/**
 * @file api/admin/[...slug].ts
 * @description Catch-all Vercel Serverless Function for remaining /api/admin/* REST endpoints
 * (dashboard, products/:id, categories/:id, orders/:id, brands, customers, inventory,
 * promotions, content, banners, articles, video-reviews, seo, finance, reports, employees,
 * activity-logs, settings, media).
 */

import { invokeAdminApi } from '../../server/app';
import type { ApiRequest, ApiResponse } from '../../server/types/http';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  const rawSlug = req.query?.slug;
  if ((!req.url || !req.url.startsWith('/api/admin/')) && rawSlug) {
    const slugPath = Array.isArray(rawSlug) ? rawSlug.join('/') : String(rawSlug);
    const qIdx = (req.url || '').indexOf('?');
    const qs = qIdx >= 0 ? (req.url || '').slice(qIdx) : '';
    req.url = `/api/admin/${slugPath.replace(/^\/+/, '')}${qs}`;
  }
  await invokeAdminApi(req, res);
}
