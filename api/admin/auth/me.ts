/**
 * @file api/admin/auth/me.ts
 * @description Vercel Serverless Function for GET /api/admin/auth/me
 */

import { handleAuthMe } from '../../../server/services/adminAuthService';
import type { ApiRequest, ApiResponse } from '../../../server/types/http';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  await handleAuthMe(req, res);
}
