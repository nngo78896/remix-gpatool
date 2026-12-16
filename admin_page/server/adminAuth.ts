/**
 * @file admin_page/server/adminAuth.ts
 * @description Re-exports unified server authentication & RBAC helpers from `server/middleware/auth.ts`
 * to maintain backward-compatible imports without duplicate auth logic.
 */

export {
  ADMIN_SESSION_COOKIE,
  SESSION_TTL_MS,
  SESSION_TTL_SECONDS,
  authenticateRequest,
  buildAuthCookieHeader,
  clearAuthCookieHeader,
  extractTokenFromRequest,
  getEnvBootstrapPasscode,
  hashPassword,
  isValidCsrfForCookieMutation,
  requireAdminAuth,
  requirePermission,
  sanitizeEmployee,
  signAdminToken,
  timingSafeStringMatch,
  verifyAdminToken,
  verifyPassword,
  type AdminAuthedRequest,
  type AuthenticatedAdminContext,
  type TokenPayload,
} from '../../server/middleware/auth';
