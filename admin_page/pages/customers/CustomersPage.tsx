/**
 * @file frontend/admin_page/pages/customers/CustomersPage.tsx
 * @description Quản lý khách hàng: phân nhóm (Doanh nghiệp / Thân thiết / Bán lẻ), lịch sử chăm sóc,
 * bảo vệ thông tin cá nhân theo quyền RBAC.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, Eye, Lock, Plus, Search, UserCheck, X } from 'lucide-react';
import {
  DemoDataNotice,
  ErrorBanner,
  LoadingState,
} from '../../components/common/AdminUi';
import { DataTable, DataTableColumn } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import { AdminCustomer, CustomerGroup } from '../../types/admin';
import {
  formatCurrencyVND,
  formatDateTimeVN,
  normalizeTextVN,
} from '../../utils/formatters';

const GROUP_LABELS: Record<CustomerGroup, { label: string; cls: string }> = {
  retail: { label: 'Khách lẻ', cls: 'bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]' },
  loyal: { label: 'Khách thân thiết', cls: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]' },
  enterprise: { label: 'Doanh nghiệp (B2B)', cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]' },
};

export const CustomersPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
  embedded?: boolean;
}> = ({ onToast, embedded = false }) => {
  const { can } = useAdminAuth();
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [piiMasked, setPiiMasked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<CustomerGroup | 'all'>('all');

  const [selected, setSelected] = useState<AdminCustomer | null>(null);
  const [careSummary, setCareSummary] = useState('');
  const [careChannel, setCareChannel] = useState<'phone' | 'zalo' | 'email' | 'store'>('phone');
  const [createOpen, setCreateOpen] = useState(false);
  const [newCustomer, setNewCustomer] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    group: 'retail' as CustomerGroup,
    companyName: '',
    taxCode: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminFetch<{ items: AdminCustomer[]; piiMasked: boolean }>('/customers');
      setCustomers(res.items);
      setPiiMasked(res.piiMasked);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách khách hàng.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = normalizeTextVN(query);
    return customers.filter((c) => {
      if (groupFilter !== 'all' && c.group !== groupFilter) return false;
      if (q) {
        const hay = normalizeTextVN(
          `${c.name} ${c.phone} ${c.email ?? ''} ${c.companyName ?? ''} ${c.taxCode ?? ''}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [customers, query, groupFilter]);

  const { page, setPage, pageSize, pagedItems: paged } = usePagination(filtered);

  useEffect(() => {
    setPage(1);
  }, [query, groupFilter, setPage]);

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await adminFetch<{ item: AdminCustomer }>('/customers', {
        method: 'POST',
        body: newCustomer,
      });
      setCustomers((prev) => [res.item, ...prev]);
      setCreateOpen(false);
      setNewCustomer({
        name: '',
        phone: '',
        email: '',
        address: '',
        group: 'retail',
        companyName: '',
        taxCode: '',
      });
      onToast('success', `Đã thêm khách hàng "${res.item.name}".`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể tạo khách hàng.');
    }
  };

  const handleAddCareLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !careSummary.trim()) return;
    try {
      const res = await adminFetch<{ item: AdminCustomer }>(`/customers/${selected.id}/care-log`, {
        method: 'POST',
        body: { channel: careChannel, summary: careSummary },
      });
      setCustomers((prev) => prev.map((c) => (c.id === res.item.id ? res.item : c)));
      setSelected(res.item);
      setCareSummary('');
      onToast('success', 'Đã lưu lịch sử chăm sóc khách hàng.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu lịch sử chăm sóc.');
    }
  };

  const columns: DataTableColumn<AdminCustomer>[] = [
    {
      key: 'name',
      header: 'Khách hàng',
      render: (c) => (
        <div className="text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A]">
            {c.group === 'enterprise' ? (
              <Building2 className="h-3.5 w-3.5 text-[#1D4ED8]" />
            ) : (
              <UserCheck className="h-3.5 w-3.5 text-[#71717A]" />
            )}
            <span>{c.name}</span>
          </div>
          {c.taxCode && <div className="text-[11px] text-[#71717A]">MST: {c.taxCode}</div>}
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Liên hệ (Bảo mật PII)',
      render: (c) => (
        <div className="text-xs">
          <div className="font-medium text-[#0A0A0A]">{c.phone}</div>
          <div className="text-[#71717A]">{c.email || '—'}</div>
        </div>
      ),
    },
    {
      key: 'group',
      header: 'Phân nhóm',
      render: (c) => (
        <span
          className={`inline-block rounded-md border px-2 py-0.5 text-xs font-medium ${
            GROUP_LABELS[c.group].cls
          }`}
        >
          {GROUP_LABELS[c.group].label}
        </span>
      ),
    },
    {
      key: 'stats',
      header: 'Đơn & Tổng chi tiêu',
      align: 'right',
      render: (c) => (
        <div className="text-xs tabular-nums">
          <div className="font-bold text-[#DC2626]">{formatCurrencyVND(c.totalSpent)}</div>
          <div className="text-[#71717A]">
            {c.totalOrders} đơn · AOV {formatCurrencyVND(c.avgOrderValue)}
          </div>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Hồ sơ',
      align: 'right',
      render: (c) => (
        <button
          type="button"
          onClick={() => setSelected(c)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E4E4E7] px-3 py-1.5 text-xs font-medium hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Chi tiết</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {embedded ? (
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">Danh sách khách hàng</h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Hồ sơ khách hàng bán lẻ, khách thân thiết và doanh nghiệp B2B.
            </p>
          </div>
        ) : (
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0A0A0A]">Quản lý khách hàng</h1>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Hồ sơ khách hàng bán lẻ, khách thân thiết và doanh nghiệp B2B.
            </p>
          </div>
        )}
        {can('customers', 'create') && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm khách hàng</span>
          </button>
        )}
      </div>

      <DemoDataNotice message="Danh sách khách hàng khởi tạo là dữ liệu demo để minh họa quy trình CRM & bảo vệ thông tin cá nhân." />

      {piiMasked && (
        <div className="flex items-center gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 text-xs text-[#1E3A8A]">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Chế độ bảo vệ dữ liệu cá nhân đang bật: Số điện thoại và email được che tự động do vai trò hiện tại chỉ có quyền Xem.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#E4E4E7] bg-white p-3 sm:p-4 sm:grid-cols-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên, SĐT, công ty, MST..."
            className="h-9 w-full rounded-lg border border-[#D4D4D8] pr-3 pl-9 text-xs"
          />
        </div>
        <select
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value as CustomerGroup | 'all')}
          className="h-9 rounded-lg border border-[#D4D4D8] px-2.5 text-xs"
        >
          <option value="all">Tất cả nhóm khách hàng</option>
          <option value="retail">Khách lẻ</option>
          <option value="loyal">Khách thân thiết</option>
          <option value="enterprise">Doanh nghiệp (B2B)</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}
      {loading && customers.length === 0 ? (
        <LoadingState />
      ) : (
        <DataTable
          rows={paged}
          columns={columns}
          page={page}
          pageSize={pageSize}
          totalItems={filtered.length}
          onPageChange={setPage}
        />
      )}

      {/* Drawer hồ sơ & lịch sử chăm sóc */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex justify-end bg-black/50"
          onClick={() => setSelected(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <h2 className="truncate text-sm sm:text-base font-bold text-[#0A0A0A]">{selected.name}</h2>
                <p className="text-xs text-[#71717A]">
                  {GROUP_LABELS[selected.group].label} · Điểm tích lũy: {selected.loyaltyPoints}
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="shrink-0 cursor-pointer">
                <X className="h-5 w-5 text-[#71717A]" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5 text-xs">
              <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 sm:p-4 space-y-1.5">
                <div><strong>SĐT:</strong> {selected.phone}</div>
                <div><strong>Email:</strong> {selected.email || 'Chưa cập nhật'}</div>
                <div><strong>Địa chỉ:</strong> {selected.address || 'Chưa cập nhật'}</div>
                {selected.companyName && (
                  <div>
                    <strong>Doanh nghiệp:</strong> {selected.companyName} (MST: {selected.taxCode})
                  </div>
                )}
                <div>
                  <strong>Ghi chú nội bộ:</strong> {selected.internalNote || 'Không có'}
                </div>
              </div>

              {can('customers', 'edit') && (
                <form onSubmit={handleAddCareLog} className="rounded-xl border border-[#E4E4E7] p-3.5 sm:p-4 space-y-3">
                  <div className="font-semibold text-[#0A0A0A]">Thêm nhật ký chăm sóc</div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={careChannel}
                      onChange={(e) => setCareChannel(e.target.value as typeof careChannel)}
                      className="h-9 w-full sm:w-auto rounded-lg border border-[#D4D4D8] px-2"
                    >
                      <option value="phone">Điện thoại</option>
                      <option value="zalo">Zalo OA</option>
                      <option value="email">Email</option>
                      <option value="store">Tại cửa hàng</option>
                    </select>
                    <input
                      value={careSummary}
                      onChange={(e) => setCareSummary(e.target.value)}
                      placeholder="Nội dung tư vấn, bảo hành, báo giá..."
                      className="h-9 w-full sm:flex-1 rounded-lg border border-[#D4D4D8] px-3"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#0A0A0A] px-3.5 py-2 font-medium text-white hover:bg-[#27272A] cursor-pointer"
                  >
                    Ghi nhận chăm sóc
                  </button>
                </form>
              )}

              <div className="rounded-xl border border-[#E4E4E7] p-4">
                <div className="font-semibold text-[#0A0A0A]">Lịch sử chăm sóc</div>
                {selected.careLogs.length === 0 ? (
                  <p className="mt-2 text-[#71717A]">Chưa có lịch sử chăm sóc.</p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {selected.careLogs.map((log) => (
                      <div key={log.id} className="border-l-2 border-[#0A0A0A] pl-3">
                        <div className="font-medium text-[#0A0A0A]">
                          [{log.channel.toUpperCase()}] {log.staffName} ·{' '}
                          <span className="text-[#71717A]">{formatDateTimeVN(log.at)}</span>
                        </div>
                        <div className="text-[#52525B]">{log.summary}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal thêm khách hàng */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-4"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onSubmit={handleCreateCustomer}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-6 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#F4F4F5] pb-3">
              <h2 className="text-base font-bold">Thêm khách hàng mới</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#71717A]" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block sm:col-span-2">
                <span className="mb-1 block font-medium">Họ tên / Đơn vị *</span>
                <input
                  required
                  value={newCustomer.name}
                  onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Số điện thoại *</span>
                <input
                  required
                  value={newCustomer.phone}
                  onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Nhóm khách hàng</span>
                <select
                  value={newCustomer.group}
                  onChange={(e) =>
                    setNewCustomer({ ...newCustomer, group: e.target.value as CustomerGroup })
                  }
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2"
                >
                  <option value="retail">Khách lẻ</option>
                  <option value="loyal">Khách thân thiết</option>
                  <option value="enterprise">Doanh nghiệp (B2B)</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Email</span>
                <input
                  type="email"
                  value={newCustomer.email}
                  onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Mã số thuế (nếu B2B)</span>
                <input
                  value={newCustomer.taxCode}
                  onChange={(e) => setNewCustomer({ ...newCustomer, taxCode: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block font-medium">Địa chỉ</span>
                <input
                  value={newCustomer.address}
                  onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-[#D4D4D8] px-4 py-2 font-medium cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#DC2626] px-4 py-2 font-medium text-white hover:bg-[#B91C1C] cursor-pointer"
              >
                Lưu khách hàng
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
