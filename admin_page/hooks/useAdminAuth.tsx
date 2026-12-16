/**
 * @file admin_page/hooks/useAdminAuth.tsx
 * @description Manages Admin authentication state using HttpOnly session cookies (/auth/me)
 * with in-memory Bearer token fallback and server-verified RBAC permissions.
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { adminFetch, setAdminAuthToken } from '../services/apiClient';
import {
  AdminAuthStatus,
  AdminModuleId,
  AdminSessionUser,
  PermissionAction,
} from '../types/admin';
import { canAccessModule, hasPermission } from '../utils/permissions';

interface AdminAuthContextValue {
  user: AdminSessionUser | null;
  authStatus: AdminAuthStatus | null;
  loading: boolean;
  setupSuperAdmin: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<void>;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  can: (moduleId: AdminModuleId, action: PermissionAction) => boolean;
  canView: (moduleId: AdminModuleId) => boolean;
  refreshAuthStatus: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AdminSessionUser | null>(null);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const [statusResult, meResult] = await Promise.allSettled([
        adminFetch<AdminAuthStatus>('/auth/status'),
        adminFetch<{ user: AdminSessionUser }>('/auth/me'),
      ]);

      if (statusResult.status === 'fulfilled') {
        setAuthStatus(statusResult.value);
      } else {
        setAuthStatus({ needsSetup: false, envPasscodeConfigured: false });
      }

      if (meResult.status === 'fulfilled' && meResult.value?.user) {
        setUser(meResult.value.user);
      } else {
        setUser(null);
      }
    } catch {
      setAuthStatus({ needsSetup: false, envPasscodeConfigured: false });
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  const setupSuperAdmin = useCallback(
    async (payload: { name: string; email: string; phone: string; password: string }) => {
      const res = await adminFetch<{ token: string; user: AdminSessionUser }>('/auth/setup', {
        method: 'POST',
        body: payload,
      });
      setAdminAuthToken(res.token);
      setUser(res.user);
      setAuthStatus((prev) => ({
        needsSetup: false,
        envPasscodeConfigured: false,
        databaseConfigured: prev?.databaseConfigured,
      }));
    },
    []
  );

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await adminFetch<{ token: string; user: AdminSessionUser }>('/auth/login', {
      method: 'POST',
      body: { identifier, password },
    });
    setAdminAuthToken(res.token);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await adminFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Bỏ qua lỗi mạng khi đăng xuất
    } finally {
      setAdminAuthToken(null);
      setUser(null);
    }
  }, []);

  const can = useCallback(
    (moduleId: AdminModuleId, action: PermissionAction) =>
      hasPermission(user?.effectivePermissions, moduleId, action),
    [user]
  );

  const canView = useCallback(
    (moduleId: AdminModuleId) => canAccessModule(user?.effectivePermissions, moduleId),
    [user]
  );

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        authStatus,
        loading,
        setupSuperAdmin,
        login,
        logout,
        can,
        canView,
        refreshAuthStatus,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth phải được sử dụng bên trong AdminAuthProvider.');
  }
  return ctx;
}
