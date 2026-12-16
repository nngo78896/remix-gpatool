/**
 * @file api/admin/orders.ts
 * @description Vercel Serverless Function for /api/admin/orders
 */

import { invokeAdminApi } from '../../server/app';
import type { ApiRequest, ApiResponse } from '../../server/types/http';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  const qIdx = (req.url || '').indexOf('?');
  const qs = qIdx >= 0 ? (req.url || '').slice(qIdx) : '';
  req.url = `/api/admin/orders${qs}`;
  await invokeAdminApi(req, res);
}
