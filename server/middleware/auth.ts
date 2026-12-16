/**
 * @file server/middleware/auth.ts
 * @description Server-side authentication & RBAC using scrypt password hashing,
 * HMAC-SHA256 tokens, HttpOnly cookies (Secure in production), Bearer support, and CSRF verification.
 */

import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type {
  AdminEmployee,
  AdminModuleId,
  AdminRoleId,
  PermissionAction,
  RolePermissionMatrix,
} from '../../admin_page/types/admin';
import { hasPermission, resolveEffectivePermissions } from '../../admin_page/utils/permissions';
import { getDb, isAdminSessionRevoked } from '../repositories/storeRepository';
import type { ApiRequest } from '../types/http';
import { isHttpsRequest, parseCookies } from '../utils/http';

export const ADMIN_SESSION_COOKIE = 'gpa_admin_session';
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
export const SESSION_TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);

const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured =
    process.env.SESSION_SECRET?.trim() || process.env.ADMIN_SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : RUNTIME_FALLBACK_SECRET;
}

export function getEnvBootstrapPasscode(): string | null {
  const val = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
  return val && val.length >= 6 ? val : null;
}

export function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(plainPassword: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(plainPassword, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function timingSafeStringMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface TokenPayload {
  jti: string;
  sub: string;
  roleId: AdminRoleId;
  exp: number;
  isEnvSuperAdmin?: boolean;
}

export function signAdminToken(
  payload: Omit<TokenPayload, 'exp' | 'jti'> & { jti?: string }
): { token: string; payload: TokenPayload } {
  const fullPayload: TokenPayload = {
    ...payload,
    jti: payload.jti ?? crypto.randomUUID(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return { token: `${encoded}.${sig}`, payload: fullPayload };
}

export function verifyAdminToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildAuthCookieHeader(token: string, req: ApiRequest): string {
  const secure = isHttpsRequest(req);
  const parts = [
    `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_TTL_SECONDS}`,
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure', 'Partitioned');
  }
  return parts.join('; ');
}

export function clearAuthCookieHeader(req: ApiRequest): string {
  const secure = isHttpsRequest(req);
  const parts = [
    `${ADMIN_SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure', 'Partitioned');
  }
  return parts.join('; ');
}

export function extractTokenFromRequest(req: ApiRequest): {
  token: string | null;
  source: 'bearer' | 'cookie' | null;
} {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer) {
      return { token: bearer, source: 'bearer' };
    }
  }
  const cookies = parseCookies(req);
  const cookieToken = cookies[ADMIN_SESSION_COOKIE];
  if (cookieToken && cookieToken.trim()) {
    return { token: cookieToken.trim(), source: 'cookie' };
  }
  return { token: null, source: null };
}

export function isValidCsrfForCookieMutation(req: ApiRequest): boolean {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  const rawHost =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : undefined) || req.headers.host;

  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.trim()) {
    try {
      const originHost = new URL(origin).host;
      if (rawHost && originHost !== rawHost) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  if (req.headers['x-requested-with']) {
    return true;
  }

  const referer = req.headers.referer;
  if (typeof referer === 'string' && referer.trim()) {
    try {
      const refHost = new URL(referer).host;
      return Boolean(rawHost && refHost === rawHost);
    } catch {
      return false;
    }
  }

  // Require either matching Origin/Referer or X-Requested-With on browser cookie mutations
  return false;
}

export interface AuthenticatedAdminContext {
  id: string;
  name: string;
  email: string;
  phone: string;
  roleId: AdminRoleId;
  effectivePermissions: RolePermissionMatrix;
}

export interface AdminAuthedRequest extends Request {
  adminUser?: AuthenticatedAdminContext;
  tokenPayload?: TokenPayload;
}

export function sanitizeEmployee(
  emp: AdminEmployee & { passwordHash?: string | null }
): AdminEmployee {
  return {
    id: emp.id,
    name: emp.name,
    email: emp.email,
    phone: emp.phone,
    roleId: emp.roleId,
    customPermissions: emp.customPermissions,
    isActive: emp.isActive,
    lastLoginAt: emp.lastLoginAt,
    createdAt: emp.createdAt,
  };
}

export async function authenticateRequest(
  req: ApiRequest
): Promise<
  | { ok: true; adminUser: AuthenticatedAdminContext; tokenPayload: TokenPayload }
  | { ok: false; status: number; error: string }
> {
  const { token, source } = extractTokenFromRequest(req);
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: 'Phiên đăng nhập Admin không hợp lệ hoặc đã hết hạn.',
    };
  }

  if (source === 'cookie' && !isValidCsrfForCookieMutation(req)) {
    return {
      ok: false,
      status: 403,
      error: 'Yêu cầu không vượt qua kiểm tra bảo mật CSRF.',
    };
  }

  const payload = verifyAdminToken(token);
  if (!payload) {
    return {
      ok: false,
      status: 401,
      error: 'Token xác thực không hợp lệ hoặc đã hết hạn.',
    };
  }

  if (payload.jti && (await isAdminSessionRevoked(payload.jti))) {
    return {
      ok: false,
      status: 401,
      error: 'Phiên đăng nhập đã được đăng xuất. Vui lòng đăng nhập lại.',
    };
  }

  if (payload.isEnvSuperAdmin) {
    return {
      ok: true,
      tokenPayload: payload,
      adminUser: {
        id: 'env-super-admin',
        name: 'Quản trị viên cấp cao',
        email: 'admin@gpatools.vn',
        phone: '1800-6868',
        roleId: 'super_admin',
        effectivePermissions: resolveEffectivePermissions('super_admin'),
      },
    };
  }

  const db = await getDb();
  const emp = db.employees.find((e) => e.id === payload.sub);
  if (!emp || !emp.isActive) {
    return {
      ok: false,
      status: 401,
      error: 'Tài khoản nhân viên đã bị khóa hoặc không tồn tại.',
    };
  }

  return {
    ok: true,
    tokenPayload: payload,
    adminUser: {
      id: emp.id,
      name: emp.name,
      email: emp.email,
      phone: emp.phone,
      roleId: emp.roleId,
      effectivePermissions: resolveEffectivePermissions(emp.roleId, emp.customPermissions),
    },
  };
}

export async function requireAdminAuth(
  req: AdminAuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const auth = await authenticateRequest(req as unknown as ApiRequest);
  if (!auth.ok) {
    res.status(auth.status).json({ error: auth.error });
    return;
  }
  req.adminUser = auth.adminUser;
  req.tokenPayload = auth.tokenPayload;
  next();
}

export function requirePermission(moduleId: AdminModuleId, action: PermissionAction) {
  return (req: AdminAuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.adminUser) {
      res.status(401).json({ error: 'Chưa xác thực phiên quản trị.' });
      return;
    }
    if (!hasPermission(req.adminUser.effectivePermissions, moduleId, action)) {
      res.status(403).json({
        error: `Bạn không có quyền "${action}" trên phân hệ "${moduleId}".`,
      });
      return;
    }
    next();
  };
}
