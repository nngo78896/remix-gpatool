/**
 * @file api/health.ts
 * @description Vercel Serverless Function for GET /api/health
 */

import { handleHealth } from '../server/services/publicService';
import type { ApiRequest, ApiResponse } from '../server/types/http';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  await handleHealth(req, res);
}
