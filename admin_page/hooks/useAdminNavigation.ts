/**
 * @file admin_page/hooks/useAdminNavigation.ts
 * @description Quản lý định tuyến nội bộ trong /admin/* kèm ngữ cảnh mở nhanh tab hoặc bản ghi cụ thể.
 */

import { useCallback, useEffect, useState } from 'react';
import { AdminRouteConfig, matchAdminRoute } from '../routes/adminRoutes';

export interface AdminNavIntent {
  tab?: string;
  itemId?: string;
  nonce: number;
}

export function useAdminNavigation() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [navIntent, setNavIntent] = useState<AdminNavIntent | null>(null);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback(
    (targetPath: string, intent?: { tab?: string; itemId?: string }) => {
      if (intent && (intent.tab || intent.itemId)) {
        setNavIntent({
          tab: intent.tab,
          itemId: intent.itemId,
          nonce: Date.now() + Math.random(),
        });
      }
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
        setPathname(targetPath);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    []
  );

  const navigateToStorefront = useCallback(() => {
    window.history.pushState(null, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, []);

  const currentRoute: AdminRouteConfig = matchAdminRoute(pathname);

  return {
    pathname,
    currentRoute,
    navIntent,
    clearNavIntent: useCallback(() => setNavIntent(null), []),
    navigate,
    navigateToStorefront,
  };
}
