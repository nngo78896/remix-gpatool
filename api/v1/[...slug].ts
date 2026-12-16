/**
 * @file api/v1/[...slug].ts
 * @description Catch-all Vercel Serverless Function forwarding `/api/v1/*` requests to the shared Express v1 router.
 */

import { invokeV1Api } from '../../server/app';
import type { ApiRequest, ApiResponse } from '../../server/types/http';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  const rawSlug = req.query?.slug;
  if ((!req.url || !req.url.startsWith('/api/v1')) && rawSlug) {
    const slugPath = Array.isArray(rawSlug) ? rawSlug.join('/') : String(rawSlug);
    const qIdx = (req.url || '').indexOf('?');
    const qs = qIdx >= 0 ? (req.url || '').slice(qIdx) : '';
    req.url = `/api/v1/${slugPath.replace(/^\/+/, '')}${qs}`;
  }
  await invokeV1Api(req, res);
}
