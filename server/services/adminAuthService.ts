/**
 * @file server/services/adminAuthService.ts
 * @description Framework-agnostic REST handlers for Admin Authentication:
 * - GET  /api/admin/auth/status
 * - POST /api/admin/auth/setup
 * - POST /api/admin/auth/login
 * - GET  /api/admin/auth/me
 * - POST /api/admin/auth/logout
 */

import type { AdminEmployee } from '../../admin_page/types/admin';
import { resolveEffectivePermissions } from '../../admin_page/utils/permissions';
import { isMysqlConfigured } from '../database/connection';
import {
  authenticateRequest,
  buildAuthCookieHeader,
  clearAuthCookieHeader,
  getEnvBootstrapPasscode,
  hashPassword,
  sanitizeEmployee,
  signAdminToken,
  timingSafeStringMatch,
  verifyPassword,
} from '../middleware/auth';
import {
  appendActivityLog,
  getDb,
  mutateDb,
  recordAdminSession,
  revokeAdminSession,
} from '../repositories/storeRepository';
import type { ApiRequest, ApiResponse } from '../types/http';
import { readJsonBody, sendJson } from '../utils/http';

export async function handleAuthStatus(_req: ApiRequest, res: ApiResponse): Promise<void> {
  const db = await getDb();
  const envPasscodeConfigured = Boolean(getEnvBootstrapPasscode());
  const hasClaimedAdmin =
    db.superAdminClaimed ||
    db.employees.some((e) => e.roleId === 'super_admin' && Boolean(e.passwordHash));
  const needsSetup = !envPasscodeConfigured && !hasClaimedAdmin;

  sendJson(res, 200, {
    needsSetup,
    envPasscodeConfigured,
    databaseConfigured: isMysqlConfigured(),
  });
}

export async function handleAuthSetup(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Phương thức không được hỗ trợ. Vui lòng sử dụng POST.' });
    return;
  }

  const envPasscode = getEnvBootstrapPasscode();
  if (envPasscode) {
    sendJson(res, 409, {
      error: 'Mật khẩu quản trị đã được cấu hình qua biến môi trường máy chủ.',
    });
    return;
  }

  const body = await readJsonBody<{
    name?: string;
    email?: string;
    phone?: string;
    password?: string;
  }>(req);

  if (!body.name || body.name.trim().length < 2) {
    sendJson(res, 400, { error: 'Vui lòng nhập họ tên quản trị viên (tối thiểu 2 ký tự).' });
    return;
  }
  if (!body.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
    sendJson(res, 400, { error: 'Vui lòng nhập email hợp lệ.' });
    return;
  }

  const cleanPassword = typeof body.password === 'string' ? body.password.trim() : '';
  if (cleanPassword.length < 8) {
    sendJson(res, 400, { error: 'Vui lòng đặt mật khẩu quản trị tối thiểu 8 ký tự.' });
    return;
  }

  try {
    const created = await mutateDb((db) => {
      const hasClaimed =
        db.superAdminClaimed ||
        db.employees.some((e) => e.roleId === 'super_admin' && Boolean(e.passwordHash));
      if (hasClaimed) {
        throw new Error('ALREADY_CLAIMED');
      }

      const now = new Date().toISOString();
      const empId = `emp-super-${Date.now()}`;
      const newAdmin: AdminEmployee & { passwordHash: string | null } = {
        id: empId,
        name: body.name!.trim(),
        email: body.email!.trim().toLowerCase(),
        phone: (body.phone ?? '').trim() || '1800-6868',
        roleId: 'super_admin',
        isActive: true,
        lastLoginAt: now,
        createdAt: now,
        passwordHash: hashPassword(cleanPassword),
      };

      db.employees.unshift(newAdmin);
      db.superAdminClaimed = true;
      appendActivityLog(db, {
        actorId: newAdmin.id,
        actorName: newAdmin.name,
        actorRole: 'super_admin',
        action: 'CLAIM_SUPER_ADMIN',
        module: 'auth',
        detail: 'Khởi tạo tài khoản Super Admin đầu tiên cho hệ thống.',
        severity: 'warning',
      });
      return newAdmin;
    });

    const { token, payload } = signAdminToken({ sub: created.id, roleId: 'super_admin' });
    await recordAdminSession(payload.jti, created.id, 'super_admin', false, payload.exp);

    sendJson(
      res,
      201,
      {
        token,
        user: {
          ...sanitizeEmployee(created),
          effectivePermissions: resolveEffectivePermissions('super_admin'),
        },
      },
      {
        'Set-Cookie': buildAuthCookieHeader(token, req),
      }
    );
  } catch (err) {
    if (err instanceof Error && err.message === 'ALREADY_CLAIMED') {
      sendJson(res, 409, {
        error: 'Tài khoản Super Admin đã được thiết lập trước đó. Vui lòng đăng nhập.',
      });
      return;
    }
    sendJson(res, 500, { error: 'Không thể khởi tạo tài khoản quản trị.' });
  }
}

export async function handleAuthLogin(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Phương thức không được hỗ trợ. Vui lòng sử dụng POST.' });
    return;
  }

  const body = await readJsonBody<{
    identifier?: string;
    password?: string;
  }>(req);

  const envPasscode = getEnvBootstrapPasscode();
  const cleanId = (body.identifier ?? '').trim().toLowerCase();
  const cleanPassword = typeof body.password === 'string' ? body.password : '';

  if (!cleanPassword.trim()) {
    sendJson(res, 401, {
      error: 'Vui lòng nhập đầy đủ thông tin tài khoản và mật khẩu quản trị.',
    });
    return;
  }

  if (
    envPasscode &&
    (!cleanId || cleanId === 'admin' || cleanId === 'admin@gpatools.vn') &&
    timingSafeStringMatch(cleanPassword, envPasscode)
  ) {
    const { token, payload } = signAdminToken({
      sub: 'env-super-admin',
      roleId: 'super_admin',
      isEnvSuperAdmin: true,
    });
    await recordAdminSession(payload.jti, 'env-super-admin', 'super_admin', true, payload.exp);

    await mutateDb((db) => {
      appendActivityLog(db, {
        actorId: 'env-super-admin',
        actorName: 'Quản trị viên cấp cao',
        actorRole: 'super_admin',
        action: 'LOGIN',
        module: 'auth',
        detail: 'Đăng nhập bằng mã quản trị môi trường.',
        severity: 'info',
      });
    });

    sendJson(
      res,
      200,
      {
        token,
        user: {
          id: 'env-super-admin',
          name: 'Quản trị viên cấp cao',
          email: 'admin@gpatools.vn',
          phone: '1800-6868',
          roleId: 'super_admin',
          effectivePermissions: resolveEffectivePermissions('super_admin'),
        },
      },
      {
        'Set-Cookie': buildAuthCookieHeader(token, req),
      }
    );
    return;
  }

  if (!cleanId) {
    sendJson(res, 401, {
      error: 'Vui lòng nhập Email hoặc Số điện thoại nhân viên quản trị.',
    });
    return;
  }

  const db = await getDb();
  const matched = db.employees.find(
    (emp) => emp.email.toLowerCase() === cleanId || emp.phone.replace(/\s+/g, '') === cleanId
  );

  if (!matched) {
    sendJson(res, 401, { error: 'Tài khoản hoặc mật khẩu quản trị không chính xác.' });
    return;
  }

  if (!matched.isActive) {
    sendJson(res, 403, { error: 'Tài khoản nhân viên hiện đang tạm khóa.' });
    return;
  }

  if (!matched.passwordHash || !verifyPassword(cleanPassword, matched.passwordHash)) {
    sendJson(res, 401, { error: 'Tài khoản hoặc mật khẩu quản trị không chính xác.' });
    return;
  }

  await mutateDb((draft) => {
    const target = draft.employees.find((e) => e.id === matched.id);
    if (target) {
      target.lastLoginAt = new Date().toISOString();
    }
    appendActivityLog(draft, {
      actorId: matched.id,
      actorName: matched.name,
      actorRole: matched.roleId,
      action: 'LOGIN',
      module: 'auth',
      detail: `Đăng nhập thành công (${matched.roleId}).`,
      severity: 'info',
    });
  });

  const { token, payload } = signAdminToken({ sub: matched.id, roleId: matched.roleId });
  await recordAdminSession(payload.jti, matched.id, matched.roleId, false, payload.exp);

  sendJson(
    res,
    200,
    {
      token,
      user: {
        ...sanitizeEmployee(matched),
        effectivePermissions: resolveEffectivePermissions(matched.roleId, matched.customPermissions),
      },
    },
    {
      'Set-Cookie': buildAuthCookieHeader(token, req),
    }
  );
}

export async function handleAuthMe(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Phương thức không được hỗ trợ. Vui lòng sử dụng GET.' });
    return;
  }

  const auth = await authenticateRequest(req);
  if (!auth.ok) {
    sendJson(res, auth.status, { error: auth.error });
    return;
  }

  sendJson(res, 200, { user: auth.adminUser });
}

export async function handleAuthLogout(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Phương thức không được hỗ trợ. Vui lòng sử dụng POST.' });
    return;
  }

  const auth = await authenticateRequest(req);
  if (auth.ok) {
    if (auth.tokenPayload.jti) {
      await revokeAdminSession(auth.tokenPayload.jti);
    }
    await mutateDb((db) => {
      appendActivityLog(db, {
        actorId: auth.adminUser.id,
        actorName: auth.adminUser.name,
        actorRole: auth.adminUser.roleId,
        action: 'LOGOUT',
        module: 'auth',
        detail: 'Đăng xuất khỏi hệ thống Admin.',
      });
    });
  }

  sendJson(
    res,
    200,
    { ok: true },
    {
      'Set-Cookie': clearAuthCookieHeader(req),
    }
  );
}
