/**
 * @file api/advisor.ts
 * @description Vercel Serverless Function for POST /api/advisor
 */

import { handleAdvisor } from '../server/services/publicService';
import type { ApiRequest, ApiResponse } from '../server/types/http';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  await handleAdvisor(req, res);
}
