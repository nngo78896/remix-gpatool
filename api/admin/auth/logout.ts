/**
 * @file api/admin/auth/logout.ts
 * @description Vercel Serverless Function for POST /api/admin/auth/logout
 */

import { handleAuthLogout } from '../../../server/services/adminAuthService';
import type { ApiRequest, ApiResponse } from '../../../server/types/http';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  await handleAuthLogout(req, res);
}
