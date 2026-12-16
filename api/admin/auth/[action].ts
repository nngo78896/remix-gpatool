/**
 * @file api/admin/auth/[action].ts
 * @description Vercel Serverless Function for /api/admin/auth/status and /api/admin/auth/setup
 */

import { handleAuthSetup, handleAuthStatus } from '../../../server/services/adminAuthService';
import type { ApiRequest, ApiResponse } from '../../../server/types/http';
import { sendJson } from '../../../server/utils/http';

function resolveAuthAction(req: ApiRequest): string {
  const raw = req.query?.action;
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
  const action = resolveAuthAction(req);
  if (action === 'status') {
    await handleAuthStatus(req, res);
    return;
  }
  if (action === 'setup') {
    await handleAuthSetup(req, res);
    return;
  }
  sendJson(res, 404, { error: 'Endpoint xác thực quản trị không tồn tại.' });
}
