/**
 * @file admin_page/layouts/AdminLayout.tsx
 * @description Khung giao diện quản trị GPA nền sáng tối giản với đúng 8 nhóm menu chính,
 * breadcrumb, tìm kiếm nhanh Ctrl+K, thông báo vận hành và phản hồi responsive.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Boxes,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileBarChart2,
  FolderTree,
  Globe,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  Package,
  PanelLeft,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Tag,
  TicketPercent,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { ADMIN_ROUTES, AdminRouteConfig } from '../routes/adminRoutes';
import { AdminModuleId } from '../types/admin';
import { ROLE_LABELS } from '../utils/permissions';

const MODULE_ICONS: Record<AdminModuleId, React.ReactNode> = {
  dashboard: <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />,
  products: <Package className="h-4 w-4 shrink-0" aria-hidden="true" />,
  categories: <FolderTree className="h-4 w-4 shrink-0" aria-hidden="true" />,
  brands: <Tag className="h-4 w-4 shrink-0" aria-hidden="true" />,
  merchandising: <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />,
  orders: <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />,
  customers: <Users className="h-4 w-4 shrink-0" aria-hidden="true" />,
  inventory: <Boxes className="h-4 w-4 shrink-0" aria-hidden="true" />,
  promotions: <TicketPercent className="h-4 w-4 shrink-0" aria-hidden="true" />,
  content: <PanelLeft className="h-4 w-4 shrink-0" aria-hidden="true" />,
  banners: <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />,
  articles: <Newspaper className="h-4 w-4 shrink-0" aria-hidden="true" />,
  video_reviews: <Video className="h-4 w-4 shrink-0" aria-hidden="true" />,
  seo: <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />,
  finance: <Wallet className="h-4 w-4 shrink-0" aria-hidden="true" />,
  reports: <FileBarChart2 className="h-4 w-4 shrink-0" aria-hidden="true" />,
  analytics: <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />,
  employees: <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />,
  activity_logs: <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />,
  settings: <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />,
};

interface AdminLayoutProps {
  currentRoute: AdminRouteConfig;
  onNavigate: (path: string, intent?: { tab?: string; itemId?: string }) => void;
  onOpenStorefront: () => void;
  alerts?: { title: string; detail: string; path: string }[];
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  currentRoute,
  onNavigate,
  onOpenStorefront,
  alerts = [],
  children,
}) => {
  const { user, canView, logout } = useAdminAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [showNotif, setShowNotif] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

  const readStorageKey = `gpa_admin_read_alerts_${user?.id || 'default'}`;
  const getAlertKey = (alert: { title: string; detail: string; path: string }) =>
    `${alert.path}|${alert.title}|${alert.detail}`;

  const [readAlertKeys, setReadAlertKeys] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(readStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(readStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setReadAlertKeys(
        Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []
      );
    } catch {
      setReadAlertKeys([]);
    }
  }, [readStorageKey]);

  const readAlertKeySet = useMemo(() => new Set(readAlertKeys), [readAlertKeys]);

  const unreadCount = useMemo(
    () => alerts.filter((a) => !readAlertKeySet.has(getAlertKey(a))).length,
    [alerts, readAlertKeySet]
  );

  const persistReadKeys = (nextKeys: string[]) => {
    const deduped = Array.from(new Set(nextKeys)).slice(-100);
    setReadAlertKeys(deduped);
    try {
      window.localStorage.setItem(readStorageKey, JSON.stringify(deduped));
    } catch {
      // Bỏ qua lỗi lưu trữ trình duyệt
    }
  };

  const handleMarkAllRead = () => {
    if (alerts.length === 0) return;
    persistReadKeys([...readAlertKeys, ...alerts.map(getAlertKey)]);
  };

  const handleMarkOneRead = (alert: { title: string; detail: string; path: string }) => {
    const key = getAlertKey(alert);
    if (!readAlertKeySet.has(key)) {
      persistReadKeys([...readAlertKeys, key]);
    }
  };

  useEffect(() => {
    if (!showNotif) return;
    const onPointerDown = (e: MouseEvent) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setShowNotif(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [showNotif]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setQuickQuery('');
        setShowNotif(false);
        setShowProfile(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visibleRoutes = useMemo(
    () =>
      ADMIN_ROUTES.filter((route) => {
        if (!route.showInSidebar) return false;
        if (route.id === 'dashboard') {
          return (
            canView('dashboard') ||
            canView('finance') ||
            canView('reports') ||
            canView('analytics')
          );
        }
        if (route.id === 'categories') {
          return canView('categories') || canView('brands');
        }
        if (route.id === 'content') {
          return (
            canView('merchandising') ||
            canView('content') ||
            canView('banners') ||
            canView('articles') ||
            canView('video_reviews')
          );
        }
        if (route.id === 'settings') {
          return canView('settings') || canView('seo') || canView('promotions');
        }
        return canView(route.id);
      }),
    [canView]
  );

  const searchableRoutes = useMemo(
    () => ADMIN_ROUTES.filter((route) => canView(route.id)),
    [canView]
  );

  const quickSearchMatches = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    return searchableRoutes.filter(
      (r) =>
        r.label.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)
    );
  }, [quickQuery, searchableRoutes]);

  const parentSidebarRoute = useMemo(() => {
    if (!currentRoute.sidebarAliasId) return null;
    return ADMIN_ROUTES.find((r) => r.id === currentRoute.sidebarAliasId) ?? null;
  }, [currentRoute]);

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-white text-[#0F172A]">
      {/* Thương hiệu GPA Admin */}
      <div className="flex h-16 items-center justify-between border-b border-[#E2E8F0] px-3.5 sm:px-4">
        <button
          type="button"
          onClick={() => {
            onNavigate('/admin');
            if (isMobile) setMobileOpen(false);
          }}
          className="flex min-w-0 items-center gap-2.5 text-left cursor-pointer"
        >
          <img
            src="/assets/aistudio/Thi_t_k__ch_a_c__t_n_08ed3828.png"
            alt="Logo GPA Tools"
            width={1964}
            height={1964}
            className="h-9 w-9 shrink-0 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 object-contain"
          />
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-[#0F172A]">
                GPA <span className="text-[#DC2626]">ADMIN</span>
              </div>
              <div className="truncate text-[11px] text-[#64748B]">
                Hệ thống quản trị
              </div>
            </div>
          )}
        </button>
        {!isMobile ? (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Mở rộng menu bên' : 'Thu gọn menu bên'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Đóng menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Đúng 8 nhóm quản trị chính, nền sáng, gọn gàng */}
      <nav aria-label="Điều hướng quản trị" className="flex-1 overflow-y-auto px-2.5 py-4">
        {(!collapsed || isMobile) && (
          <div className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            Danh mục quản trị
          </div>
        )}
        <div className="space-y-1">
          {visibleRoutes.map((item) => {
            const active =
              currentRoute.id === item.id || currentRoute.sidebarAliasId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={collapsed && !isMobile ? item.label : undefined}
                onClick={() => {
                  onNavigate(item.path);
                  if (isMobile) setMobileOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FEF2F2] font-semibold text-[#DC2626]'
                    : 'font-medium text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`}
              >
                <span className={active ? 'text-[#DC2626]' : 'text-[#64748B]'}>
                  {MODULE_ICONS[item.id]}
                </span>
                {(!collapsed || isMobile) && (
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Chân sidebar: Quay về trang bán hàng */}
      <div className="border-t border-[#E2E8F0] p-3">
        <button
          type="button"
          onClick={onOpenStorefront}
          className={`flex w-full items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer ${
            collapsed && !isMobile ? 'justify-center px-2' : ''
          }`}
          title="Mở website bán hàng GPA Tools"
        >
          <ExternalLink className="h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
          {(!collapsed || isMobile) && (
            <span className="whitespace-nowrap">Xem website bán hàng</span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="gpa-admin-shell min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* Sidebar Desktop cố định */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-[#E2E8F0] bg-white transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(false)}</div>
      </aside>

      {/* Sidebar Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[252px] max-w-[82vw] shrink-0 border-r border-[#E2E8F0] bg-white shadow-md">
            {renderSidebarContent(true)}
          </div>
          <div
            className="flex-1 bg-[#0F172A]/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Cột nội dung chính */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Mở menu quản trị"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC] lg:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>

              {/* Breadcrumb & Tiêu đề trang hiện tại */}
              <div className="min-w-0">
                <nav
                  aria-label="Breadcrumb"
                  className="flex min-w-0 items-center gap-1.5 text-xs text-[#64748B]"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate('/admin')}
                    className="font-medium hover:text-[#DC2626] cursor-pointer whitespace-nowrap"
                  >
                    GPA Admin
                  </button>
                  {parentSidebarRoute && (
                    <>
                      <span className="text-[#CBD5E1]">/</span>
                      <button
                        type="button"
                        onClick={() => onNavigate(parentSidebarRoute.path)}
                        className="truncate font-medium hover:text-[#DC2626] cursor-pointer"
                      >
                        {parentSidebarRoute.label}
                      </button>
                    </>
                  )}
                  <span className="text-[#CBD5E1]">/</span>
                  <span className="truncate font-semibold text-[#0F172A]">
                    {currentRoute.label}
                  </span>
                </nav>
                <p className="hidden xl:block truncate text-[11px] text-[#64748B]">
                  {currentRoute.description}
                </p>
              </div>
            </div>

            {/* Tìm kiếm nhanh module + Thông báo + Tài khoản */}
            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className="relative hidden md:block w-64 lg:w-72">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Tìm nhanh mục quản trị... (Ctrl+K)"
                  className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pr-3 pl-9 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#DC2626] focus:bg-white focus:outline-none"
                />
                {quickSearchMatches.length > 0 && (
                  <div className="absolute right-0 left-0 top-[calc(100%+6px)] z-40 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-md">
                    {quickSearchMatches.slice(0, 6).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onNavigate(m.path);
                          setQuickQuery('');
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[#F8FAFC] hover:text-[#DC2626] cursor-pointer"
                      >
                        <span className="flex items-center gap-2 font-medium">
                          {MODULE_ICONS[m.id]}
                          <span>{m.label}</span>
                        </span>
                        <span className="text-[10px] text-[#94A3B8]">{m.path}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Chuông thông báo vận hành */}
              <div ref={notifContainerRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowNotif((prev) => !prev);
                    setShowProfile(false);
                  }}
                  aria-label="Thông báo hệ thống"
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>
                {showNotif && (
                  <div className="fixed inset-x-3 top-16 z-40 rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-[372px]">
                    <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2">
                      <span className="text-xs font-semibold text-[#0F172A] whitespace-nowrap">
                        Cảnh báo vận hành ({unreadCount})
                      </span>
                      <div className="flex items-center gap-2">
                        {alerts.length > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            disabled={unreadCount === 0}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                              unreadCount > 0
                                ? 'bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer'
                                : 'bg-[#F8FAFC] text-[#94A3B8] cursor-default'
                            }`}
                          >
                            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{unreadCount > 0 ? 'Đã đọc hết tất cả' : 'Đã đọc hết'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowNotif(false)}
                          className="text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
                        >
                          Đóng
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto">
                      {alerts.length === 0 ? (
                        <p className="py-4 text-center text-xs text-[#64748B]">
                          Chưa có cảnh báo mới.
                        </p>
                      ) : (
                        alerts.map((a, idx) => {
                          const isRead = readAlertKeySet.has(getAlertKey(a));
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                handleMarkOneRead(a);
                                setShowNotif(false);
                                onNavigate(a.path);
                              }}
                              className={`block w-full rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                                isRead
                                  ? 'border-[#F1F5F9] bg-[#F8FAFC] opacity-70 hover:border-[#CBD5E1] hover:opacity-100'
                                  : 'border-[#E2E8F0] bg-white hover:border-[#DC2626]'
                              }`}
                            >
                              <div className="flex items-start gap-2">
                                {!isRead && (
                                  <span
                                    aria-hidden="true"
                                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#DC2626]"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div
                                    className={`text-xs ${
                                      isRead
                                        ? 'font-medium text-[#475569]'
                                        : 'font-semibold text-[#0F172A]'
                                    }`}
                                  >
                                    {a.title}
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-[#64748B]">
                                    {a.detail}
                                  </div>
                                </div>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Hồ sơ nhân viên */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowProfile((prev) => !prev);
                    setShowNotif(false);
                  }}
                  className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-left hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#DC2626] text-xs font-bold text-white">
                    {user?.name?.charAt(0).toUpperCase() ?? 'A'}
                  </span>
                  <div className="hidden sm:block max-w-[140px]">
                    <div className="truncate text-xs font-semibold text-[#0F172A]">
                      {user?.name}
                    </div>
                    <div className="truncate text-[10px] text-[#64748B]">
                      {user ? ROLE_LABELS[user.roleId] : ''}
                    </div>
                  </div>
                </button>

                {showProfile && (
                  <div className="fixed inset-x-3 top-16 z-40 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-md sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-60">
                    <div className="border-b border-[#F1F5F9] px-3 py-2">
                      <div className="text-xs font-semibold text-[#0F172A]">{user?.name}</div>
                      <div className="text-[11px] text-[#64748B]">{user?.email}</div>
                      <div className="mt-1 text-[11px] font-semibold text-[#DC2626]">
                        {user ? ROLE_LABELS[user.roleId] : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfile(false);
                        logout();
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Nội dung từng phân hệ */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1440px] space-y-5 sm:space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
};
