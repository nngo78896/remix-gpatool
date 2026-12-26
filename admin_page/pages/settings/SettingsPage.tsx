/**
 * @file frontend/admin_page/pages/settings/SettingsPage.tsx
 * @description Nhóm 8: Cài đặt hệ thống — Thông tin website, SEO mặc định, Vận chuyển & Thanh toán, Khuyến mãi & Đánh giá, Tài khoản & Bảo mật.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Globe,
  RefreshCw,
  Save,
  ShieldCheck,
  Store,
  TicketPercent,
  Truck,
} from 'lucide-react';
import { AdminPageHeader, ErrorBanner, LoadingState } from '../../components/common/AdminUi';
import { ImageInputField } from '../../components/common/AdminImageField';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { adminFetch } from '../../services/apiClient';
import { StoreSettings } from '../../types/admin';
import { formatDateTimeVN } from '../../utils/formatters';
import { ROLE_LABELS } from '../../utils/permissions';
import { PromotionsPage } from '../promotions/PromotionsPage';
import { SeoManagementPage } from '../seo/SeoManagementPage';

export type SettingsHubTab = 'store' | 'seo' | 'commerce' | 'promotions' | 'security';

export const SettingsPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
  onNavigate?: (path: string, intent?: { tab?: string; itemId?: string }) => void;
  initialTab?: SettingsHubTab;
}> = ({ onToast, onNavigate, initialTab }) => {
  const { user, can, canView } = useAdminAuth();

  const availableTabs = useMemo(() => {
    const list: { id: SettingsHubTab; label: string; icon: React.ReactNode }[] = [];
    if (canView('settings')) {
      list.push({
        id: 'store',
        label: 'Thông tin website',
        icon: <Store className="h-3.5 w-3.5" />,
      });
    }
    if (canView('seo')) {
      list.push({
        id: 'seo',
        label: 'SEO mặc định',
        icon: <Globe className="h-3.5 w-3.5" />,
      });
    }
    if (canView('settings')) {
      list.push({
        id: 'commerce',
        label: 'Vận chuyển & Thanh toán',
        icon: <Truck className="h-3.5 w-3.5" />,
      });
    }
    if (canView('promotions')) {
      list.push({
        id: 'promotions',
        label: 'Khuyến mãi & Đánh giá',
        icon: <TicketPercent className="h-3.5 w-3.5" />,
      });
    }
    if (canView('settings')) {
      list.push({
        id: 'security',
        label: 'Tài khoản & Bảo mật',
        icon: <ShieldCheck className="h-3.5 w-3.5" />,
      });
    }
    return list;
  }, [canView]);

  const [activeTab, setActiveTab] = useState<SettingsHubTab>(() => {
    if (initialTab && availableTabs.some((t) => t.id === initialTab)) return initialTab;
    return availableTabs[0]?.id ?? 'store';
  });

  // Chỉ đồng bộ khi initialTab thực sự thay đổi từ điều hướng bên ngoài (tránh ghi đè tab người dùng vừa bấm)
  const prevInitialTabRef = useRef<SettingsHubTab | undefined>(initialTab);
  useEffect(() => {
    if (prevInitialTabRef.current === initialTab) return;
    prevInitialTabRef.current = initialTab;
    if (!initialTab) return;
    if (availableTabs.some((t) => t.id === initialTab)) {
      setActiveTab(initialTab);
    }
  }, [initialTab, availableTabs]);

  // Nếu tab hiện tại không còn nằm trong quyền xem thì chuyển về tab đầu tiên hợp lệ
  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.some((t) => t.id === activeTab)) {
      setActiveTab(availableTabs[0].id);
    }
  }, [availableTabs, activeTab]);

  const [form, setForm] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const editable = can('settings', 'edit');
  const needsStoreSettings = activeTab === 'store' || activeTab === 'commerce' || activeTab === 'security';

  const loadSettings = useCallback(async () => {
    if (!canView('settings')) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await adminFetch<{ settings: StoreSettings }>('/settings');
      setForm(res.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải cấu hình hệ thống.');
    } finally {
      setLoading(false);
    }
  }, [canView]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const res = await adminFetch<{ settings: StoreSettings }>('/settings', {
        method: 'PUT',
        body: form,
      });
      setForm(res.settings);
      onToast('success', 'Đã lưu cài đặt hệ thống cửa hàng.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu cài đặt.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <AdminPageHeader
        title="Cài đặt"
        subtitle="Thông tin website, SEO mặc định, cấu hình vận chuyển/thanh toán, khuyến mãi và bảo mật hệ thống."
        actions={
          needsStoreSettings && canView('settings') ? (
            <button
              type="button"
              onClick={loadSettings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Tải lại cấu hình</span>
            </button>
          ) : undefined
        }
      />

      {availableTabs.length > 1 && (
        <div className="flex w-full sm:inline-flex sm:w-auto overflow-x-auto no-scrollbar items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white p-1 sm:p-1.5">
          {availableTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      )}

      {activeTab === 'seo' && <SeoManagementPage embedded onToast={onToast} />}
      {activeTab === 'promotions' && <PromotionsPage embedded onToast={onToast} />}

      {needsStoreSettings && (
        <>
          {error && <ErrorBanner message={error} onRetry={loadSettings} />}
          {loading && !form && <LoadingState />}

          {form && (
            <form onSubmit={handleSave} className="space-y-4 sm:space-y-6">
              {form.maintenanceMode && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                  <div>
                    <span className="font-semibold">Chế độ bảo trì đang BẬT: </span>
                    <span>Cấu hình đánh dấu website đang tạm bảo trì để nâng cấp.</span>
                  </div>
                </div>
              )}

              {activeTab === 'store' && (
                <>
                  {/* Thông tin cửa hàng */}
                  <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-1 border-b border-[#F4F4F5] pb-3">
                      <h2 className="text-sm font-semibold text-[#0A0A0A]">
                        Thông tin website & Liên hệ
                      </h2>
                      <span className="text-[11px] text-[#71717A]">
                        Cập nhật lần cuối: {formatDateTimeVN(form.updatedAt)}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
                      <label className="block text-xs font-medium text-[#0A0A0A]">
                        Tên cửa hàng
                        <input
                          type="text"
                          disabled={!editable}
                          value={form.storeName}
                          onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                          className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm disabled:bg-[#F4F4F5]"
                        />
                      </label>
                      <label className="block text-xs font-medium text-[#0A0A0A]">
                        Khẩu hiệu (Tagline)
                        <input
                          type="text"
                          disabled={!editable}
                          value={form.tagline}
                          onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                          className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm disabled:bg-[#F4F4F5]"
                        />
                      </label>
                      <label className="block text-xs font-medium text-[#0A0A0A]">
                        Hotline hỗ trợ
                        <input
                          type="text"
                          disabled={!editable}
                          value={form.hotline}
                          onChange={(e) => setForm({ ...form, hotline: e.target.value })}
                          className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm disabled:bg-[#F4F4F5]"
                        />
                      </label>
                      <label className="block text-xs font-medium text-[#0A0A0A]">
                        Số điện thoại kinh doanh
                        <input
                          type="text"
                          disabled={!editable}
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                          className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm disabled:bg-[#F4F4F5]"
                        />
                      </label>
                      <label className="block text-xs font-medium text-[#0A0A0A]">
                        Email liên hệ
                        <input
                          type="email"
                          disabled={!editable}
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                          className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm disabled:bg-[#F4F4F5]"
                        />
                      </label>
                      <div className="md:col-span-2">
                        <ImageInputField
                          label="Logo cửa hàng"
                          fit="contain"
                          disabled={!editable}
                          value={form.logoUrl}
                          onChange={(url) => setForm({ ...form, logoUrl: url })}
                          onErrorToast={(msg) => onToast('error', msg)}
                        />
                      </div>
                      <label className="block text-xs font-medium text-[#0A0A0A] md:col-span-2">
                        Địa chỉ showroom & kho trung tâm
                        <input
                          type="text"
                          disabled={!editable}
                          value={form.address}
                          onChange={(e) => setForm({ ...form, address: e.target.value })}
                          className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm disabled:bg-[#F4F4F5]"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Mạng xã hội */}
                  <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
                    <h2 className="border-b border-[#F4F4F5] pb-3 text-sm font-semibold text-[#0A0A0A]">
                      Kênh mạng xã hội & CSKH
                    </h2>
                    <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
                      <label className="block text-xs font-medium text-[#0A0A0A]">
                        Facebook URL
                        <input
                          type="text"
                          disabled={!editable}
                          value={form.socialFacebook}
                          onChange={(e) => setForm({ ...form, socialFacebook: e.target.value })}
                          className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm disabled:bg-[#F4F4F5]"
                        />
                      </label>
                      <label className="block text-xs font-medium text-[#0A0A0A]">
                        Zalo OA URL
                        <input
                          type="text"
                          disabled={!editable}
                          value={form.socialZalo}
                          onChange={(e) => setForm({ ...form, socialZalo: e.target.value })}
                          className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm disabled:bg-[#F4F4F5]"
                        />
                      </label>
                      <label className="block text-xs font-medium text-[#0A0A0A]">
                        TikTok URL
                        <input
                          type="text"
                          disabled={!editable}
                          value={form.socialTiktok}
                          onChange={(e) => setForm({ ...form, socialTiktok: e.target.value })}
                          className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm disabled:bg-[#F4F4F5]"
                        />
                      </label>
                      <label className="block text-xs font-medium text-[#0A0A0A]">
                        YouTube URL
                        <input
                          type="text"
                          disabled={!editable}
                          value={form.socialYoutube}
                          onChange={(e) => setForm({ ...form, socialYoutube: e.target.value })}
                          className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm disabled:bg-[#F4F4F5]"
                        />
                      </label>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'commerce' && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
                    <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
                      <h2 className="border-b border-[#F4F4F5] pb-3 text-sm font-semibold text-[#0A0A0A]">
                        Thuế VAT, Định dạng & Vận chuyển
                      </h2>
                      <div className="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-2">
                        <label className="block text-xs font-medium text-[#0A0A0A]">
                          Định dạng ngày
                          <select
                            disabled={!editable}
                            value={form.dateFormat}
                            onChange={(e) =>
                              setForm({ ...form, dateFormat: e.target.value as StoreSettings['dateFormat'] })
                            }
                            className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm disabled:bg-[#F4F4F5]"
                          >
                            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                          </select>
                        </label>
                        <label className="block text-xs font-medium text-[#0A0A0A]">
                          Thuế VAT (%)
                          <input
                            type="number"
                            min={0}
                            max={30}
                            disabled={!editable}
                            value={form.vatRatePercent}
                            onChange={(e) => setForm({ ...form, vatRatePercent: Number(e.target.value) })}
                            className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm tabular-nums disabled:bg-[#F4F4F5]"
                          />
                        </label>
                        <label className="block text-xs font-medium text-[#0A0A0A]">
                          Ngưỡng miễn phí vận chuyển (VNĐ)
                          <input
                            type="number"
                            min={0}
                            disabled={!editable}
                            value={form.freeShippingThreshold}
                            onChange={(e) =>
                              setForm({ ...form, freeShippingThreshold: Number(e.target.value) })
                            }
                            className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm tabular-nums disabled:bg-[#F4F4F5]"
                          />
                        </label>
                        <label className="block text-xs font-medium text-[#0A0A0A]">
                          Phí giao hàng mặc định (VNĐ)
                          <input
                            type="number"
                            min={0}
                            disabled={!editable}
                            value={form.defaultShippingFee}
                            onChange={(e) => setForm({ ...form, defaultShippingFee: Number(e.target.value) })}
                            className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm tabular-nums disabled:bg-[#F4F4F5]"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
                      <h2 className="border-b border-[#F4F4F5] pb-3 text-sm font-semibold text-[#0A0A0A]">
                        Phương thức thanh toán
                      </h2>
                      <div className="space-y-2.5 text-xs">
                        <label className="flex items-center gap-2.5 font-medium text-[#0A0A0A] cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={!editable}
                            checked={form.enableCod}
                            onChange={(e) => setForm({ ...form, enableCod: e.target.checked })}
                            className="h-4 w-4 rounded accent-[#DC2626]"
                          />
                          <span>Cho phép thanh toán khi nhận hàng (COD)</span>
                        </label>
                        <label className="flex items-center gap-2.5 font-medium text-[#0A0A0A] cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={!editable}
                            checked={form.enableBankTransfer}
                            onChange={(e) => setForm({ ...form, enableBankTransfer: e.target.checked })}
                            className="h-4 w-4 rounded accent-[#DC2626]"
                          />
                          <span>Cho phép chuyển khoản ngân hàng / VietQR</span>
                        </label>
                        <label className="flex items-center gap-2.5 font-medium text-[#0A0A0A] cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={!editable}
                            checked={form.enablePaymentGateway}
                            onChange={(e) => setForm({ ...form, enablePaymentGateway: e.target.checked })}
                            className="h-4 w-4 rounded accent-[#DC2626]"
                          />
                          <span>Bật cổng thanh toán trực tuyến</span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Chính sách bảo hành & đổi trả */}
                  <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
                    <h2 className="border-b border-[#F4F4F5] pb-3 text-sm font-semibold text-[#0A0A0A]">
                      Chính sách bảo hành & Đổi trả
                    </h2>
                    <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-4">
                      <label className="block text-xs font-medium text-[#0A0A0A]">
                        Số ngày hỗ trợ đổi trả lỗi NSX
                        <input
                          type="number"
                          min={0}
                          disabled={!editable}
                          value={form.returnPolicyDays}
                          onChange={(e) => setForm({ ...form, returnPolicyDays: Number(e.target.value) })}
                          className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm tabular-nums disabled:bg-[#F4F4F5]"
                        />
                      </label>
                      <label className="block text-xs font-medium text-[#0A0A0A] md:col-span-3">
                        Tóm tắt chính sách bảo hành hiển thị trên phiếu/website
                        <input
                          type="text"
                          disabled={!editable}
                          value={form.warrantyPolicySummary}
                          onChange={(e) => setForm({ ...form, warrantyPolicySummary: e.target.value })}
                          className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm disabled:bg-[#F4F4F5]"
                        />
                      </label>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'security' && (
                <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
                  <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 sm:p-5 space-y-3.5">
                    <h2 className="border-b border-[#F4F4F5] pb-3 text-sm font-semibold text-[#0A0A0A]">
                      Cảnh báo vận hành & Chế độ bảo trì
                    </h2>
                    <div className="space-y-3 text-xs">
                      <label className="flex items-center gap-2.5 font-medium text-[#0A0A0A] cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!editable}
                          checked={form.notifyNewOrderEmail}
                          onChange={(e) => setForm({ ...form, notifyNewOrderEmail: e.target.checked })}
                          className="h-4 w-4 rounded accent-[#DC2626]"
                        />
                        <span>Thông báo email khi phát sinh đơn hàng mới</span>
                      </label>
                      <label className="flex items-center gap-2.5 font-medium text-[#0A0A0A] cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!editable}
                          checked={form.notifyLowStock}
                          onChange={(e) => setForm({ ...form, notifyLowStock: e.target.checked })}
                          className="h-4 w-4 rounded accent-[#DC2626]"
                        />
                        <span>Hiển thị cảnh báo khi sản phẩm dưới ngưỡng tồn tối thiểu</span>
                      </label>
                      <label className="flex items-center gap-2.5 font-semibold text-[#DC2626] cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          disabled={!editable}
                          checked={form.maintenanceMode}
                          onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
                          className="h-4 w-4 rounded accent-[#DC2626]"
                        />
                        <span>Bật chế độ bảo trì hệ thống</span>
                      </label>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 sm:p-5 space-y-3.5 text-xs">
                    <h2 className="border-b border-[#F4F4F5] pb-3 text-sm font-semibold text-[#0A0A0A]">
                      Tài khoản quản trị & Phân quyền
                    </h2>
                    {user && (
                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
                        <div className="font-bold text-[#0F172A]">{user.name}</div>
                        <div className="text-[#475569]">{user.email}</div>
                        <div className="inline-block rounded border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0F172A]">
                          Vai trò: {ROLE_LABELS[user.roleId]}
                        </div>
                      </div>
                    )}
                    {(canView('employees') || canView('activity_logs')) && onNavigate && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {canView('employees') && (
                          <button
                            type="button"
                            onClick={() => onNavigate('/admin/employees')}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 font-semibold text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                          >
                            <span>Quản lý tài khoản nhân viên</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canView('activity_logs') && (
                          <button
                            type="button"
                            onClick={() => onNavigate('/admin/activity-logs')}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 font-semibold text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                          >
                            <span>Xem nhật ký & Sao lưu dữ liệu</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {editable && (
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#DC2626] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
                  >
                    <Save className="h-4 w-4" />
                    <span>{saving ? 'Đang lưu cài đặt...' : 'Lưu cài đặt hệ thống'}</span>
                  </button>
                </div>
              )}
            </form>
          )}
        </>
      )}
    </div>
  );
};
