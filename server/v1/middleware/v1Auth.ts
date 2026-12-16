/**
 * @file server/v1/middleware/v1Auth.ts
 * @description Authentication and RBAC authorization middleware for `/api/v1/admin/*` routes.
 */

import type { NextFunction, Request, Response } from 'express';
import type { AdminModuleId, PermissionAction } from '../../../admin_page/types/admin';
import { hasPermission } from '../../../admin_page/utils/permissions';
import { type AdminAuthedRequest, authenticateRequest } from '../../middleware/auth';
import { sendV1Error, V1ApiError } from '../utils/response';

export async function requireV1AdminAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authCtx = await authenticateRequest(req as unknown as import('../../types/http').ApiRequest);
    if (!authCtx.ok) {
      throw new V1ApiError(
        authCtx.status === 403 ? 403 : 401,
        authCtx.status === 403 ? 'CSRF_FORBIDDEN' : 'UNAUTHORIZED',
        authCtx.error || 'Yêu cầu đăng nhập quản trị viên hợp lệ để truy cập tài nguyên này.'
      );
    }
    (req as AdminAuthedRequest).adminUser = authCtx.adminUser;
    (req as AdminAuthedRequest).tokenPayload = authCtx.tokenPayload;
    next();
  } catch (err) {
    sendV1Error(res, err);
  }
}

export function requireV1Permission(moduleId: AdminModuleId, action: PermissionAction) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = (req as AdminAuthedRequest).adminUser;
    if (!user) {
      sendV1Error(
        res,
        new V1ApiError(401, 'UNAUTHORIZED', 'Phiên đăng nhập quản trị không hợp lệ.')
      );
      return;
    }
    if (!hasPermission(user.effectivePermissions, moduleId, action)) {
      sendV1Error(
        res,
        new V1ApiError(
          403,
          'FORBIDDEN',
          `Tài khoản không có quyền "${action}" tại phân hệ "${moduleId}".`
        )
      );
      return;
    }
    next();
  };
}
