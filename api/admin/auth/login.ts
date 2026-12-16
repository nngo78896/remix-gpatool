/**
 * @file api/admin/auth/login.ts
 * @description Vercel Serverless Function for POST /api/admin/auth/login
 */

import { handleAuthLogin } from '../../../server/services/adminAuthService';
import type { ApiRequest, ApiResponse } from '../../../server/types/http';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  await handleAuthLogin(req, res);
}
