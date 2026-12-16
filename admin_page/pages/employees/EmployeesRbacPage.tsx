/**
 * @file frontend/admin_page/pages/employees/EmployeesRbacPage.tsx
 * @description Quản lý Nhân viên & Phân quyền RBAC (6 vai trò chuẩn và ma trận quyền 16 phân hệ × 6 hành động).
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Edit3,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  ConfirmDialog,
  ErrorBanner,
  LoadingState,
} from '../../components/common/AdminUi';
import { PaginationBar } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import {
  AdminEmployee,
  AdminModuleId,
  AdminRoleId,
  PermissionAction,
  RolePermissionMatrix,
} from '../../types/admin';
import { formatDateTimeVN } from '../../utils/formatters';
import {
  ADMIN_MODULE_LABELS,
  ALL_PERMISSION_ACTIONS,
  DEFAULT_ROLE_MATRICES,
  resolveEffectivePermissions,
  ROLE_LABELS,
} from '../../utils/permissions';

interface EmployeesResponse {
  items: AdminEmployee[];
}

const ROLE_OPTIONS: AdminRoleId[] = [
  'super_admin',
  'store_owner',
  'accountant',
  'store_manager',
  'sales_staff',
  'content_seo',
];

export const EmployeesRbacPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
  embedded?: boolean;
}> = ({ onToast, embedded = false }) => {
  const { user, can } = useAdminAuth();
  const [employees, setEmployees] = useState<AdminEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    phone: '',
    roleId: 'sales_staff' as AdminRoleId,
    password: '',
  });

  const [editingEmployee, setEditingEmployee] = useState<AdminEmployee | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRoleId, setEditRoleId] = useState<AdminRoleId>('sales_staff');
  const [editActive, setEditActive] = useState(true);
  const [editMatrix, setEditMatrix] = useState<RolePermissionMatrix>(
    DEFAULT_ROLE_MATRICES.sales_staff
  );
  const [useCustomMatrix, setUseCustomMatrix] = useState(false);

  const [passwordTarget, setPasswordTarget] = useState<AdminEmployee | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<AdminEmployee | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const employeesPagination = usePagination(employees);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminFetch<EmployeesResponse>('/employees');
      setEmployees(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách nhân viên.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const openEditModal = (emp: AdminEmployee) => {
    setEditingEmployee(emp);
    setEditName(emp.name);
    setEditPhone(emp.phone);
    setEditRoleId(emp.roleId);
    setEditActive(emp.isActive);
    setUseCustomMatrix(Boolean(emp.customPermissions));
    setEditMatrix(resolveEffectivePermissions(emp.roleId, emp.customPermissions));
  };

  const handleRoleChangeInEdit = (nextRole: AdminRoleId) => {
    setEditRoleId(nextRole);
    if (!useCustomMatrix) {
      setEditMatrix(resolveEffectivePermissions(nextRole));
    }
  };

  const toggleMatrixCell = (mod: AdminModuleId, action: PermissionAction) => {
    setUseCustomMatrix(true);
    setEditMatrix((prev) => {
      const current = prev[mod] ?? [];
      const exists = current.includes(action);
      const nextActions = exists
        ? current.filter((a) => a !== action)
        : [...current, action];
      return {
        ...prev,
        [mod]: nextActions,
      };
    });
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createForm.password.length < 8) {
      onToast('error', 'Mật khẩu nhân viên phải có tối thiểu 8 ký tự.');
      return;
    }
    setSubmitting(true);
    try {
      await adminFetch('/employees', {
        method: 'POST',
        body: createForm,
      });
      setCreateOpen(false);
      setCreateForm({
        name: '',
        email: '',
        phone: '',
        roleId: 'sales_staff',
        password: '',
      });
      onToast('success', 'Đã tạo tài khoản nhân viên mới.');
      await loadEmployees();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể tạo nhân viên.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;
    setSubmitting(true);
    try {
      await adminFetch(`/employees/${editingEmployee.id}`, {
        method: 'PUT',
        body: {
          name: editName.trim(),
          phone: editPhone.trim(),
          roleId: editRoleId,
          isActive: editActive,
          customPermissions: useCustomMatrix ? editMatrix : null,
        },
      });
      setEditingEmployee(null);
      onToast('success', 'Đã cập nhật thông tin & phân quyền nhân viên.');
      await loadEmployees();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể cập nhật nhân viên.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordTarget) return;
    if (newPassword.length < 8) {
      onToast('error', 'Mật khẩu mới phải có tối thiểu 8 ký tự.');
      return;
    }
    setSubmitting(true);
    try {
      await adminFetch(`/employees/${passwordTarget.id}/password`, {
        method: 'PATCH',
        body: { newPassword },
      });
      setPasswordTarget(null);
      setNewPassword('');
      onToast('success', `Đã đặt lại mật khẩu cho ${passwordTarget.name}.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể đặt lại mật khẩu.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEmployee = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await adminFetch(`/employees/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      onToast('success', `Đã xóa tài khoản ${deleteTarget.name}.`);
      await loadEmployees();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa nhân viên.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {embedded ? (
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">Nhân viên & Phân quyền (RBAC)</h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Quản lý tài khoản nội bộ theo vai trò chuẩn và phân quyền chi tiết từng phân hệ.
            </p>
          </div>
        ) : (
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0A0A0A]">Nhân viên & Phân quyền (RBAC)</h1>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Quản lý tài khoản nội bộ theo 6 vai trò chuẩn và tinh chỉnh quyền chi tiết trên 16 phân hệ.
            </p>
          </div>
        )}

        <div className="flex items-center gap-2">
          {can('employees', 'create') && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm nhân viên</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadEmployees}
            aria-label="Làm mới danh sách nhân viên"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#52525B] hover:text-[#0A0A0A] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadEmployees} />}
      {loading && employees.length === 0 ? (
        <LoadingState />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs sm:text-sm">
              <thead className="bg-[#FAFAFA] text-xs font-semibold uppercase text-[#52525B]">
                <tr>
                  <th className="px-3 py-2.5 sm:px-5 sm:py-3">Nhân viên</th>
                  <th className="px-3 py-2.5 sm:px-5 sm:py-3">Liên hệ</th>
                  <th className="px-3 py-2.5 sm:px-5 sm:py-3">Vai trò</th>
                  <th className="px-3 py-2.5 sm:px-5 sm:py-3">Trạng thái</th>
                  <th className="px-3 py-2.5 sm:px-5 sm:py-3">Đăng nhập gần nhất</th>
                  <th className="px-3 py-2.5 sm:px-5 sm:py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F4F5]">
                {employeesPagination.pagedItems.map((emp) => (
                  <tr key={emp.id} className="hover:bg-[#FAFAFA]">
                    <td className="px-3 py-2.5 sm:px-5 sm:py-3.5">
                      <div className="font-semibold text-[#0A0A0A]">{emp.name}</div>
                      <div className="text-xs text-[#71717A]">{emp.email}</div>
                    </td>
                    <td className="px-3 py-2.5 sm:px-5 sm:py-3.5 text-xs text-[#52525B] tabular-nums whitespace-nowrap">
                      {emp.phone || '—'}
                    </td>
                    <td className="px-3 py-2.5 sm:px-5 sm:py-3.5">
                      <div className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 text-xs font-medium text-[#0A0A0A] whitespace-nowrap">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#DC2626]" />
                        <span>{ROLE_LABELS[emp.roleId]}</span>
                      </div>
                      {emp.customPermissions && (
                        <div className="mt-1 text-[10px] font-medium text-[#1D4ED8]">
                          Có tùy chỉnh quyền riêng
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 sm:px-5 sm:py-3.5">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
                          emp.isActive
                            ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                            : 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]'
                        }`}
                      >
                        {emp.isActive ? 'Đang hoạt động' : 'Tạm khóa'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 sm:px-5 sm:py-3.5 text-xs text-[#52525B] tabular-nums whitespace-nowrap">
                      {formatDateTimeVN(emp.lastLoginAt)}
                    </td>
                    <td className="px-3 py-2.5 sm:px-5 sm:py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {can('employees', 'edit') && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(emp)}
                              title="Chỉnh sửa & Phân quyền"
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E4E4E7] px-2.5 text-xs font-medium text-[#0A0A0A] hover:border-[#0A0A0A] cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>Quyền</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPasswordTarget(emp);
                                setNewPassword('');
                              }}
                              title="Đặt lại mật khẩu"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#52525B] hover:border-[#0A0A0A] hover:text-[#0A0A0A] cursor-pointer"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        {can('employees', 'delete') && emp.id !== user?.id && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(emp)}
                            title="Xóa tài khoản"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#52525B] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={employeesPagination.page}
            pageSize={employeesPagination.pageSize}
            totalItems={employeesPagination.totalItems}
            onPageChange={employeesPagination.setPage}
            unitLabel="nhân viên"
          />
        </div>
      )}

      {/* Modal tạo nhân viên */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2.5 sm:p-4"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onSubmit={handleCreateEmployee}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl border border-[#E4E4E7] bg-white p-4 sm:p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#F4F4F5] pb-3">
              <h3 className="text-base font-semibold text-[#0A0A0A]">Tạo tài khoản nhân viên</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded p-1 text-[#71717A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="block text-xs font-medium text-[#0A0A0A]">
              Họ và tên *
              <input
                type="text"
                required
                value={createForm.name}
                onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-[#0A0A0A]">
                Email đăng nhập *
                <input
                  type="email"
                  required
                  value={createForm.email}
                  onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))}
                  className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-medium text-[#0A0A0A]">
                Số điện thoại
                <input
                  type="tel"
                  value={createForm.phone}
                  onChange={(e) => setCreateForm((f) => ({ ...f, phone: e.target.value }))}
                  className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-[#0A0A0A]">
              Vai trò (RBAC)
              <select
                value={createForm.roleId}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, roleId: e.target.value as AdminRoleId }))
                }
                className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option
                    key={r}
                    value={r}
                    disabled={r === 'super_admin' && user?.roleId !== 'super_admin'}
                  >
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#0A0A0A]">
              Mật khẩu ban đầu (tối thiểu 8 ký tự) *
              <input
                type="password"
                minLength={8}
                required
                value={createForm.password}
                onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-[#D4D4D8] px-4 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Đang tạo...' : 'Tạo nhân viên'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal sửa nhân viên & Ma trận RBAC 16×6 */}
      {editingEmployee && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2.5 sm:p-4"
          onClick={() => setEditingEmployee(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-4xl flex-col rounded-xl border border-[#E4E4E7] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <h3 className="truncate text-sm sm:text-base font-semibold text-[#0A0A0A]">
                  Chỉnh sửa & Phân quyền: {editingEmployee.name}
                </h3>
                <p className="truncate text-xs text-[#71717A]">{editingEmployee.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingEmployee(null)}
                className="shrink-0 rounded p-1 text-[#71717A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4 sm:space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <label className="block text-xs font-medium text-[#0A0A0A]">
                  Họ tên
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm"
                  />
                </label>
                <label className="block text-xs font-medium text-[#0A0A0A]">
                  Số điện thoại
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm"
                  />
                </label>
                <label className="block text-xs font-medium text-[#0A0A0A]">
                  Vai trò mặc định
                  <select
                    value={editRoleId}
                    onChange={(e) => handleRoleChangeInEdit(e.target.value as AdminRoleId)}
                    className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option
                        key={r}
                        value={r}
                        disabled={r === 'super_admin' && user?.roleId !== 'super_admin'}
                      >
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-medium text-[#0A0A0A]">
                  Trạng thái tài khoản
                  <select
                    value={editActive ? 'active' : 'locked'}
                    onChange={(e) => setEditActive(e.target.value === 'active')}
                    className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm"
                  >
                    <option value="active">Đang hoạt động</option>
                    <option value="locked">Tạm khóa</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2.5 text-xs">
                <label className="flex items-center gap-2 font-medium text-[#0A0A0A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useCustomMatrix}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setUseCustomMatrix(next);
                      if (!next) setEditMatrix(resolveEffectivePermissions(editRoleId));
                    }}
                    className="h-4 w-4 rounded border-[#D4D4D8] accent-[#DC2626]"
                  />
                  <span>Ghi đè ma trận phân quyền chi tiết cho riêng nhân viên này</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setUseCustomMatrix(false);
                    setEditMatrix(resolveEffectivePermissions(editRoleId));
                  }}
                  className="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
                >
                  Khôi phục theo vai trò {ROLE_LABELS[editRoleId]}
                </button>
              </div>

              {/* Ma trận 16 phân hệ × 6 hành động */}
              <div className="overflow-x-auto rounded-xl border border-[#E4E4E7]">
                <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs">
                  <thead className="bg-[#FAFAFA] font-semibold text-[#52525B]">
                    <tr>
                      <th className="px-2.5 py-2 sm:px-4 sm:py-2.5">Phân hệ hệ thống</th>
                      {ALL_PERMISSION_ACTIONS.map((act) => (
                        <th key={act.id} className="px-2 py-2 sm:px-3 sm:py-2.5 text-center whitespace-nowrap">
                          {act.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F4F4F5] bg-white">
                    {(Object.keys(ADMIN_MODULE_LABELS) as AdminModuleId[]).map((modId) => (
                      <tr key={modId} className="hover:bg-[#FAFAFA]">
                        <td className="px-2.5 py-2 sm:px-4 sm:py-2.5 font-medium text-[#0A0A0A] whitespace-nowrap">
                          {ADMIN_MODULE_LABELS[modId]}
                        </td>
                        {ALL_PERMISSION_ACTIONS.map((act) => {
                          const checked = editMatrix[modId]?.includes(act.id) ?? false;
                          return (
                            <td key={act.id} className="px-2 py-2 sm:px-3 sm:py-2.5 text-center">
                              <input
                                type="checkbox"
                                aria-label={`${ADMIN_MODULE_LABELS[modId]} - ${act.label}`}
                                checked={checked}
                                onChange={() => toggleMatrixCell(modId, act.id)}
                                className="h-4 w-4 rounded border-[#D4D4D8] accent-[#DC2626] cursor-pointer"
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E4E4E7] px-4 py-3 sm:px-6 sm:py-4">
              <button
                type="button"
                onClick={() => setEditingEmployee(null)}
                className="rounded-lg border border-[#D4D4D8] px-4 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Đang lưu...' : 'Lưu phân quyền'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal đặt lại mật khẩu */}
      {passwordTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2.5 sm:p-4"
          onClick={() => setPasswordTarget(null)}
        >
          <form
            onSubmit={handleResetPassword}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-[#E4E4E7] bg-white p-4 sm:p-6 shadow-xl space-y-4"
          >
            <h3 className="text-base font-semibold text-[#0A0A0A]">
              Đặt lại mật khẩu: {passwordTarget.name}
            </h3>
            <label className="block text-xs font-medium text-[#0A0A0A]">
              Mật khẩu mới (tối thiểu 8 ký tự)
              <input
                type="password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                className="rounded-lg border border-[#D4D4D8] px-4 py-2 text-xs font-medium"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#27272A] cursor-pointer"
              >
                Cập nhật mật khẩu
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa tài khoản nhân viên"
        description={`Bạn chắc chắn muốn xóa vĩnh viễn tài khoản "${deleteTarget?.name}" (${deleteTarget?.email})?`}
        confirmLabel="Xóa tài khoản"
        loading={submitting}
        onConfirm={handleDeleteEmployee}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
