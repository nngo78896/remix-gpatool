/**
 * @file admin_page/routes/adminRoutes.ts
 * @description Định nghĩa 8 nhóm menu quản trị tinh gọn chuẩn GPA Tools và các đường dẫn điều hướng sâu (deep-link).
 */

import { AdminModuleId } from '../types/admin';

export interface AdminRouteConfig {
  id: AdminModuleId;
  path: string;
  label: string;
  description: string;
  showInSidebar: boolean;
  sidebarAliasId?: AdminModuleId;
}

export const ADMIN_ROUTES: AdminRouteConfig[] = [
  // =========================================================================
  // 8 NHÓM QUẢN TRỊ CHÍNH (HIỂN THỊ TRÊN MENU BÊN)
  // =========================================================================
  {
    id: 'dashboard',
    path: '/admin',
    label: 'Tổng quan',
    description: 'Đơn hàng mới, doanh thu, sản phẩm cần cập nhật và cảnh báo vận hành',
    showInSidebar: true,
  },
  {
    id: 'products',
    path: '/admin/products',
    label: 'Sản phẩm',
    description: 'Quản lý tập trung sản phẩm, biến thể, giá bán, thông số và nơi hiển thị',
    showInSidebar: true,
  },
  {
    id: 'categories',
    path: '/admin/categories',
    label: 'Danh mục & Thương hiệu',
    description: 'Cây danh mục nhiều cấp không giới hạn độ sâu và quản lý trang thương hiệu',
    showInSidebar: true,
  },
  {
    id: 'content',
    path: '/admin/content',
    label: 'Giao diện & Nội dung',
    description: 'Bố cục trang chủ, banner, bài viết, video review, trang tĩnh và thư viện media',
    showInSidebar: true,
  },
  {
    id: 'orders',
    path: '/admin/orders',
    label: 'Đơn hàng',
    description: 'Danh sách đơn hàng, chi tiết xử lý, thanh toán và giao vận',
    showInSidebar: true,
  },
  {
    id: 'inventory',
    path: '/admin/inventory',
    label: 'Kho hàng & Nhà cung cấp',
    description: 'Tồn kho thực tế, phiếu nhập/xuất/điều chỉnh và nhà cung cấp',
    showInSidebar: true,
  },
  {
    id: 'customers',
    path: '/admin/customers',
    label: 'Khách hàng & Nhân sự',
    description: 'Hồ sơ khách hàng, tài khoản nhân viên, phân quyền RBAC và nhật ký thao tác',
    showInSidebar: true,
  },
  {
    id: 'settings',
    path: '/admin/settings',
    label: 'Cài đặt',
    description: 'Thông tin cửa hàng, SEO mặc định, vận chuyển, thanh toán và khuyến mãi',
    showInSidebar: true,
  },

  // =========================================================================
  // ĐƯỜNG DẪN CHUYÊN SÂU (ÁNH XẠ VÀO 8 NHÓM CHÍNH, KHÔNG TẠO MENU THỪA)
  // =========================================================================
  {
    id: 'brands',
    path: '/admin/brands',
    label: 'Danh mục & Thương hiệu',
    description: 'Quản lý thương hiệu, logo, banner và sản phẩm nổi bật của hãng',
    showInSidebar: false,
    sidebarAliasId: 'categories',
  },
  {
    id: 'merchandising',
    path: '/admin/merchandising',
    label: 'Giao diện & Nội dung',
    description: 'Quản lý các khối hiển thị sản phẩm trên trang chủ và trang danh mục/hãng',
    showInSidebar: false,
    sidebarAliasId: 'content',
  },
  {
    id: 'banners',
    path: '/admin/banners',
    label: 'Giao diện & Nội dung',
    description: 'Quản lý banner desktop, mobile và lịch hiển thị',
    showInSidebar: false,
    sidebarAliasId: 'content',
  },
  {
    id: 'articles',
    path: '/admin/articles',
    label: 'Giao diện & Nội dung',
    description: 'Quản lý bài viết hướng dẫn, tin tức và liên kết sản phẩm động',
    showInSidebar: false,
    sidebarAliasId: 'content',
  },
  {
    id: 'video_reviews',
    path: '/admin/video-reviews',
    label: 'Giao diện & Nội dung',
    description: 'Quản lý video review và các trang nội dung tĩnh',
    showInSidebar: false,
    sidebarAliasId: 'content',
  },
  {
    id: 'employees',
    path: '/admin/employees',
    label: 'Khách hàng & Nhân sự',
    description: 'Tài khoản nhân viên và phân quyền RBAC',
    showInSidebar: false,
    sidebarAliasId: 'customers',
  },
  {
    id: 'activity_logs',
    path: '/admin/activity-logs',
    label: 'Khách hàng & Nhân sự',
    description: 'Nhật ký thao tác vận hành và bảo mật',
    showInSidebar: false,
    sidebarAliasId: 'customers',
  },
  {
    id: 'seo',
    path: '/admin/seo',
    label: 'Cài đặt · SEO mặc định',
    description: 'Cấu hình SEO toàn website, redirect 301/302 và kiểm tra SEO',
    showInSidebar: false,
    sidebarAliasId: 'settings',
  },
  {
    id: 'promotions',
    path: '/admin/promotions',
    label: 'Cài đặt · Khuyến mãi',
    description: 'Mã giảm giá, chương trình ưu đãi và kiểm duyệt đánh giá',
    showInSidebar: false,
    sidebarAliasId: 'settings',
  },
  {
    id: 'finance',
    path: '/admin/finance',
    label: 'Tổng quan · Tài chính',
    description: 'Doanh thu thuần, giá vốn, chi phí và đối soát tài chính',
    showInSidebar: false,
    sidebarAliasId: 'dashboard',
  },
  {
    id: 'reports',
    path: '/admin/reports',
    label: 'Tổng quan · Báo cáo',
    description: 'Báo cáo tổng hợp bán hàng và xuất CSV',
    showInSidebar: false,
    sidebarAliasId: 'dashboard',
  },
  {
    id: 'analytics',
    path: '/admin/analytics',
    label: 'Tổng quan · Lưu lượng',
    description: 'Phễu chuyển đổi và tích hợp GA4',
    showInSidebar: false,
    sidebarAliasId: 'dashboard',
  },
];

export function matchAdminRoute(pathname: string): AdminRouteConfig {
  const clean = pathname.replace(/\/+$/, '') || '/admin';
  const found = ADMIN_ROUTES.find((r) => r.path === clean);
  return found ?? ADMIN_ROUTES[0];
}
