/**
 * @file frontend/admin_page/AdminApp.tsx
 * @description Điểm vào gốc của Hệ thống Quản trị Admin GPA Tools (/admin/*) với 8 nhóm menu tinh gọn.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { LoadingState, ToastBanner } from './components/common/AdminUi';
import { AdminAuthProvider, useAdminAuth } from './hooks/useAdminAuth';
import { useAdminNavigation } from './hooks/useAdminNavigation';
import { AdminLayout } from './layouts/AdminLayout';
import { AnalyticsTrafficPage } from './pages/analytics/AnalyticsTrafficPage';
import { AdminLoginPage } from './pages/auth/AdminLoginPage';
import { CatalogClassificationPage } from './pages/catalog/CatalogClassificationPage';
import { ContentHubTab, ContentManagementPage } from './pages/content/ContentManagementPage';
import { DashboardOverviewPage } from './pages/dashboard/DashboardOverviewPage';
import { InventoryPage } from './pages/inventory/InventoryPage';
import { OrdersPage } from './pages/orders/OrdersPage';
import { PeopleHubTab, PeopleManagementPage } from './pages/people/PeopleManagementPage';
import { ProductsPage } from './pages/products/ProductsPage';
import { ReportsCenterPage } from './pages/reports/ReportsCenterPage';
import { SettingsHubTab, SettingsPage } from './pages/settings/SettingsPage';
import { ADMIN_ROUTES } from './routes/adminRoutes';
import { adminFetch } from './services/apiClient';
import { AdminModuleId } from './types/admin';

interface BellAlert {
  title: string;
  detail: string;
  path: string;
}

const AdminShell: React.FC = () => {
  const { user, loading, canView } = useAdminAuth();
  const { currentRoute, navIntent, clearNavIntent, navigate, navigateToStorefront } =
    useAdminNavigation();
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [alerts, setAlerts] = useState<BellAlert[]>([]);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Nạp cảnh báo vận hành cho chuông thông báo trên Header
  useEffect(() => {
    if (!user || !canView('dashboard')) {
      setAlerts([]);
      return;
    }
    let cancelled = false;
    adminFetch<{
      summary: { pendingOrdersCount: number };
      lowStockCount: number;
      outOfStockCount: number;
      productsNeedingUpdate?: { id: string }[];
      pendingContent?: { id: string }[];
    }>('/dashboard?range=30d')
      .then((res) => {
        if (cancelled) return;
        const nextAlerts: BellAlert[] = [];
        if (res.summary.pendingOrdersCount > 0) {
          nextAlerts.push({
            title: `${res.summary.pendingOrdersCount} đơn hàng cần xử lý`,
            detail: 'Kiểm tra xác nhận, đóng gói và giao vận.',
            path: '/admin/orders',
          });
        }
        if (res.outOfStockCount > 0 || res.lowStockCount > 0) {
          nextAlerts.push({
            title: `Cảnh báo tồn kho (${res.outOfStockCount} hết / ${res.lowStockCount} sắp hết)`,
            detail: 'Nhập bổ sung tồn kho để tránh gián đoạn bán hàng.',
            path: '/admin/inventory',
          });
        }
        if ((res.productsNeedingUpdate?.length ?? 0) > 0) {
          nextAlerts.push({
            title: `${res.productsNeedingUpdate?.length} sản phẩm thiếu thông tin`,
            detail: 'Cần bổ sung ảnh, giá, mô tả hoặc thông số kỹ thuật.',
            path: '/admin/products',
          });
        }
        if ((res.pendingContent?.length ?? 0) > 0) {
          nextAlerts.push({
            title: `${res.pendingContent?.length} nội dung đang chờ xuất bản`,
            detail: 'Bài viết nháp, banner đang ẩn hoặc hẹn lịch.',
            path: '/admin/content',
          });
        }
        setAlerts(nextAlerts);
      })
      .catch(() => {
        // Bỏ qua lỗi nạp thông báo phụ
      });
    return () => {
      cancelled = true;
    };
  }, [user, canView, currentRoute.id]);

  // Xóa intent một lần sau khi route đã tiếp nhận để tránh tự mở lại modal khi chuyển trang
  useEffect(() => {
    if (!navIntent) return;
    const t = window.setTimeout(() => clearNavIntent(), 400);
    return () => window.clearTimeout(t);
  }, [navIntent, clearNavIntent]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] p-4 sm:p-6">
        <div className="w-full max-w-sm">
          <LoadingState label="Đang kiểm tra phiên quản trị GPA..." />
        </div>
      </div>
    );
  }

  if (!user) {
    return <AdminLoginPage onBackStorefront={navigateToStorefront} />;
  }

  const canAccessRoute = (routeId: AdminModuleId): boolean => {
    if (routeId === 'dashboard' || routeId === 'finance') {
      return canView('dashboard') || canView('finance') || canView('reports') || canView('analytics');
    }
    if (routeId === 'categories' || routeId === 'brands') {
      return canView('categories') || canView('brands');
    }
    if (
      routeId === 'content' ||
      routeId === 'merchandising' ||
      routeId === 'banners' ||
      routeId === 'articles' ||
      routeId === 'video_reviews'
    ) {
      return (
        canView('merchandising') ||
        canView('content') ||
        canView('banners') ||
        canView('articles') ||
        canView('video_reviews')
      );
    }
    if (routeId === 'customers' || routeId === 'employees' || routeId === 'activity_logs') {
      return canView('customers') || canView('employees') || canView('activity_logs');
    }
    if (routeId === 'settings' || routeId === 'seo' || routeId === 'promotions') {
      return canView('settings') || canView('seo') || canView('promotions');
    }
    return canView(routeId);
  };

  const hasRoutePermission = canAccessRoute(currentRoute.id);

  const renderActivePage = () => {
    if (!hasRoutePermission) {
      const firstPermitted = ADMIN_ROUTES.filter((r) => r.showInSidebar).find((r) =>
        canAccessRoute(r.id)
      );
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#FECACA] bg-white px-4 py-10 sm:px-6 sm:py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#DC2626]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-bold text-[#0A0A0A]">
            Không có quyền truy cập phân hệ này (403)
          </h2>
          <p className="mt-1 max-w-md text-xs text-[#52525B]">
            Vai trò tài khoản hiện tại của bạn không được cấp quyền xem phân hệ &ldquo;{currentRoute.label}&rdquo;.
          </p>
          {firstPermitted && (
            <button
              type="button"
              onClick={() => navigate(firstPermitted.path)}
              className="mt-5 rounded-lg bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#27272A] cursor-pointer"
            >
              Về phân hệ {firstPermitted.label}
            </button>
          )}
        </div>
      );
    }

    const intentTab = navIntent?.tab;
    const intentItemId = navIntent?.itemId;

    switch (currentRoute.id) {
      case 'dashboard':
        return (
          <DashboardOverviewPage
            onNavigate={navigate}
            onToast={showToast}
            initialTab={intentTab === 'finance' ? 'finance' : 'overview'}
          />
        );
      case 'finance':
        return (
          <DashboardOverviewPage onNavigate={navigate} onToast={showToast} initialTab="finance" />
        );
      case 'reports':
        return <ReportsCenterPage onToast={showToast} />;
      case 'analytics':
        return <AnalyticsTrafficPage onToast={showToast} />;
      case 'products':
        return (
          <ProductsPage
            onToast={showToast}
            onNavigate={navigate}
            focusItemId={intentItemId}
          />
        );
      case 'categories':
      case 'brands':
        return (
          <CatalogClassificationPage
            onToast={showToast}
            onNavigate={navigate}
            initialTab={
              intentTab === 'brands' || currentRoute.id === 'brands' ? 'brands' : 'categories'
            }
            focusItemId={intentItemId}
          />
        );
      case 'content':
      case 'merchandising':
      case 'banners':
      case 'articles':
      case 'video_reviews': {
        const defaultTab: ContentHubTab =
          currentRoute.id === 'banners'
            ? 'banners'
            : currentRoute.id === 'articles'
              ? 'articles'
              : currentRoute.id === 'video_reviews'
                ? 'video_other'
                : 'layout';
        return (
          <ContentManagementPage
            onToast={showToast}
            onNavigate={navigate}
            initialTab={(intentTab as ContentHubTab) || defaultTab}
            focusItemId={intentItemId}
          />
        );
      }
      case 'orders':
        return <OrdersPage onToast={showToast} />;
      case 'inventory':
        return <InventoryPage onToast={showToast} />;
      case 'customers':
      case 'employees':
      case 'activity_logs': {
        const defaultPeopleTab: PeopleHubTab =
          currentRoute.id === 'employees'
            ? 'employees'
            : currentRoute.id === 'activity_logs'
              ? 'activity_logs'
              : 'customers';
        return (
          <PeopleManagementPage
            onToast={showToast}
            initialTab={(intentTab as PeopleHubTab) || defaultPeopleTab}
          />
        );
      }
      case 'settings':
      case 'seo':
      case 'promotions': {
        const defaultSettingsTab: SettingsHubTab =
          currentRoute.id === 'seo'
            ? 'seo'
            : currentRoute.id === 'promotions'
              ? 'promotions'
              : 'store';
        return (
          <SettingsPage
            onToast={showToast}
            onNavigate={navigate}
            initialTab={(intentTab as SettingsHubTab) || defaultSettingsTab}
          />
        );
      }
      default:
        return (
          <DashboardOverviewPage onNavigate={navigate} onToast={showToast} initialTab="overview" />
        );
    }
  };

  return (
    <>
      <AdminLayout
        currentRoute={currentRoute}
        onNavigate={navigate}
        onOpenStorefront={navigateToStorefront}
        alerts={alerts}
      >
        {renderActivePage()}
      </AdminLayout>
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
};

export const AdminApp: React.FC = () => (
  <AdminAuthProvider>
    <AdminShell />
  </AdminAuthProvider>
);

export default AdminApp;
