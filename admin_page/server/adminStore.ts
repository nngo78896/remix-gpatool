/**
 * @file admin_page/server/adminStore.ts
 * @description Re-exports unified MySQL + fallback repository from `server/repositories/storeRepository.ts`
 * so there is only one database/persistence layer across local Express and Vercel Serverless Functions.
 */

import { getUploadsDir } from '../../server/repositories/storeRepository';

export const UPLOADS_DIR = getUploadsDir();

export {
  appendActivityLog,
  getDb,
  mutateDb,
  recordAdminSession,
  restoreDbFromBackup,
  revokeAdminSession,
  isAdminSessionRevoked,
} from '../../server/repositories/storeRepository';
