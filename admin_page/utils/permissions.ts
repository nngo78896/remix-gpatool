/**
 * @file frontend/admin_page/utils/permissions.ts
 * @description Định nghĩa 6 vai trò chuẩn và ma trận phân quyền RBAC chi tiết (6 hành động × 16 phân hệ).
 */

import {
  AdminEmployee,
  AdminModuleId,
  AdminRoleId,
  PermissionAction,
  RolePermissionMatrix,
} from '../types/admin';

export const ALL_PERMISSION_ACTIONS: { id: PermissionAction; label: string }[] = [
  { id: 'view', label: 'Xem' },
  { id: 'create', label: 'Tạo mới' },
  { id: 'edit', label: 'Chỉnh sửa' },
  { id: 'delete', label: 'Xóa' },
  { id: 'export', label: 'Xuất file' },
  { id: 'approve', label: 'Phê duyệt' },
];

export const ADMIN_MODULE_LABELS: Record<AdminModuleId, string> = {
  dashboard: 'Dashboard',
  products: 'Sản phẩm',
  categories: 'Danh mục',
  brands: 'Thương hiệu',
  merchandising: 'Trưng bày, hiển thị',
  orders: 'Đơn hàng',
  customers: 'Khách hàng',
  inventory: 'Quản lý kho',
  promotions: 'Khuyến mãi',
  content: 'Quản lý nội dung',
  banners: 'Banner & Slider',
  articles: 'Bài viết & Tin tức',
  video_reviews: 'Video Review',
  seo: 'Quản lý SEO',
  finance: 'Tài chính & Kế toán',
  analytics: 'Truy cập & Hiệu quả',
  reports: 'Báo cáo tổng hợp',
  employees: 'Nhân viên & Phân quyền',
  activity_logs: 'Nhật ký hoạt động',
  settings: 'Cài đặt hệ thống',
};

export const ROLE_LABELS: Record<AdminRoleId, string> = {
  super_admin: 'Super Admin',
  store_owner: 'Chủ cửa hàng',
  accountant: 'Kế toán',
  store_manager: 'Quản lý cửa hàng',
  sales_staff: 'Nhân viên bán hàng',
  content_seo: 'Nhân viên nội dung / SEO',
};

const FULL_PERMS: PermissionAction[] = ['view', 'create', 'edit', 'delete', 'export', 'approve'];
const VIEW_CREATE_EDIT: PermissionAction[] = ['view', 'create', 'edit'];
const VIEW_EDIT: PermissionAction[] = ['view', 'edit'];
const VIEW_EXPORT: PermissionAction[] = ['view', 'export'];

export const DEFAULT_ROLE_MATRICES: Record<AdminRoleId, RolePermissionMatrix> = {
  super_admin: {
    dashboard: FULL_PERMS,
    products: FULL_PERMS,
    categories: FULL_PERMS,
    brands: FULL_PERMS,
    merchandising: FULL_PERMS,
    orders: FULL_PERMS,
    customers: FULL_PERMS,
    inventory: FULL_PERMS,
    promotions: FULL_PERMS,
    content: FULL_PERMS,
    banners: FULL_PERMS,
    articles: FULL_PERMS,
    video_reviews: FULL_PERMS,
    seo: FULL_PERMS,
    finance: FULL_PERMS,
    analytics: FULL_PERMS,
    reports: FULL_PERMS,
    employees: FULL_PERMS,
    activity_logs: FULL_PERMS,
    settings: FULL_PERMS,
  },
  store_owner: {
    dashboard: ['view', 'export'],
    products: FULL_PERMS,
    categories: FULL_PERMS,
    brands: FULL_PERMS,
    merchandising: FULL_PERMS,
    orders: FULL_PERMS,
    customers: FULL_PERMS,
    inventory: FULL_PERMS,
    promotions: FULL_PERMS,
    content: FULL_PERMS,
    banners: FULL_PERMS,
    articles: FULL_PERMS,
    video_reviews: FULL_PERMS,
    seo: FULL_PERMS,
    finance: FULL_PERMS,
    analytics: ['view', 'export'],
    reports: ['view', 'export', 'approve'],
    employees: ['view', 'create', 'edit', 'approve'],
    activity_logs: ['view', 'export'],
    settings: ['view', 'edit'],
  },
  accountant: {
    dashboard: ['view', 'export'],
    products: ['view', 'export'],
    categories: ['view'],
    brands: ['view'],
    merchandising: ['view'],
    orders: ['view', 'export', 'approve'],
    customers: ['view', 'export'],
    inventory: ['view', 'export'],
    promotions: ['view'],
    content: [],
    banners: [],
    articles: [],
    video_reviews: [],
    seo: [],
    finance: ['view', 'create', 'edit', 'export', 'approve'],
    analytics: ['view'],
    reports: ['view', 'export', 'approve'],
    employees: [],
    activity_logs: ['view'],
    settings: [],
  },
  store_manager: {
    dashboard: ['view', 'export'],
    products: ['view', 'create', 'edit', 'export', 'approve'],
    categories: ['view', 'create', 'edit'],
    brands: ['view', 'create', 'edit'],
    merchandising: ['view', 'create', 'edit', 'approve'],
    orders: ['view', 'create', 'edit', 'export', 'approve'],
    customers: ['view', 'create', 'edit', 'export'],
    inventory: ['view', 'create', 'edit', 'export', 'approve'],
    promotions: ['view', 'create', 'edit', 'approve'],
    content: ['view', 'edit'],
    banners: ['view', 'create', 'edit'],
    articles: ['view', 'create', 'edit'],
    video_reviews: ['view', 'create', 'edit'],
    seo: ['view', 'edit'],
    finance: ['view'],
    analytics: ['view'],
    reports: ['view', 'export'],
    employees: ['view'],
    activity_logs: ['view'],
    settings: ['view'],
  },
  sales_staff: {
    dashboard: ['view'],
    products: ['view'],
    categories: ['view'],
    brands: ['view'],
    merchandising: ['view'],
    orders: VIEW_CREATE_EDIT,
    customers: VIEW_CREATE_EDIT,
    inventory: ['view'],
    promotions: ['view'],
    content: [],
    banners: [],
    articles: [],
    video_reviews: [],
    seo: [],
    finance: [],
    analytics: [],
    reports: [],
    employees: [],
    activity_logs: [],
    settings: [],
  },
  content_seo: {
    dashboard: ['view'],
    products: VIEW_EDIT,
    categories: VIEW_CREATE_EDIT,
    brands: VIEW_CREATE_EDIT,
    merchandising: ['view', 'create', 'edit', 'approve'],
    orders: [],
    customers: [],
    inventory: [],
    promotions: VIEW_CREATE_EDIT,
    content: ['view', 'create', 'edit', 'approve'],
    banners: ['view', 'create', 'edit', 'approve'],
    articles: ['view', 'create', 'edit', 'approve'],
    video_reviews: ['view', 'create', 'edit', 'approve'],
    seo: ['view', 'create', 'edit', 'export'],
    finance: [],
    analytics: VIEW_EXPORT,
    reports: [],
    employees: [],
    activity_logs: [],
    settings: [],
  },
};

export function resolveEffectivePermissions(
  roleId: AdminRoleId,
  customPermissions?: Partial<RolePermissionMatrix>
): RolePermissionMatrix {
  const base = DEFAULT_ROLE_MATRICES[roleId];
  const merged = {} as RolePermissionMatrix;
  (Object.keys(ADMIN_MODULE_LABELS) as AdminModuleId[]).forEach((mod) => {
    merged[mod] = customPermissions?.[mod] ? [...customPermissions[mod]!] : [...base[mod]];
  });
  return merged;
}

export function hasPermission(
  permissions: RolePermissionMatrix | undefined,
  moduleId: AdminModuleId,
  action: PermissionAction
): boolean {
  if (!permissions) return false;
  return Array.isArray(permissions[moduleId]) && permissions[moduleId].includes(action);
}

export function canAccessModule(
  permissions: RolePermissionMatrix | undefined,
  moduleId: AdminModuleId
): boolean {
  return hasPermission(permissions, moduleId, 'view');
}

export function getEmployeeModuleActions(
  employee: Pick<AdminEmployee, 'roleId' | 'customPermissions'>,
  moduleId: AdminModuleId
): PermissionAction[] {
  return resolveEffectivePermissions(employee.roleId, employee.customPermissions)[moduleId];
}
