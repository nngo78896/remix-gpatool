/**
 * @file frontend/admin_page/pages/analytics/AnalyticsTrafficPage.tsx
 * @description Quản lý Truy cập & Hiệu quả chuyển đổi: hiển thị trung thực trạng thái tích hợp GA4 / GTM / Search Console.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Info,
  RefreshCw,
  Save,
  Settings2,
} from 'lucide-react';
import {
  ErrorBanner,
  LoadingState,
  StatCard,
} from '../../components/common/AdminUi';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { adminFetch } from '../../services/apiClient';
import {
  AnalyticsIntegrationConfig,
  AnalyticsSnapshot,
} from '../../types/admin';
import { formatNumberVN } from '../../utils/formatters';

interface AnalyticsResponse {
  config: AnalyticsIntegrationConfig;
  snapshot: AnalyticsSnapshot;
}

export const AnalyticsTrafficPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
}> = ({ onToast }) => {
  const { can } = useAdminAuth();
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [ga4Id, setGa4Id] = useState('');
  const [gtmId, setGtmId] = useState('');
  const [gscConnected, setGscConnected] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminFetch<AnalyticsResponse>('/analytics');
      setData(res);
      setGa4Id(res.config.ga4MeasurementId);
      setGtmId(res.config.gtmContainerId);
      setGscConnected(res.config.gscConnected);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu phân tích.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminFetch('/analytics/config', {
        method: 'PUT',
        body: {
          ga4MeasurementId: ga4Id.trim(),
          gtmContainerId: gtmId.trim(),
          gscConnected,
        },
      });
      onToast('success', 'Đã lưu cấu hình tích hợp GA4 / GTM / Search Console.');
      await loadAnalytics();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu cấu hình đo lường.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-[#0A0A0A]">Truy cập & Hiệu quả chuyển đổi</h1>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Giám sát phễu mua hàng, lượt xem trang và kết nối Google Analytics 4 / Tag Manager / Search Console.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAnalytics}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Kiểm tra lại kết nối</span>
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadAnalytics} />}
      {loading && !data && <LoadingState />}

      {data && (
        <>
          {/* Thông báo trung thực về trạng thái kết nối GA4 */}
          <div
            role="status"
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs ${
              data.snapshot.isConnected
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
                : 'border-[#FDE68A] bg-[#FFFBEB] text-[#78350F]'
            }`}
          >
            {data.snapshot.isConnected ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
            )}
            <div>
              <span className="font-semibold">
                {data.snapshot.isConnected ? 'Đã khai báo mã đo lường GA4: ' : 'Chưa kết nối công cụ đo lường: '}
              </span>
              <span>{data.snapshot.dataSourceLabel}</span>
            </div>
          </div>

          {/* KPI lưu lượng truy cập */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="Lượt truy cập"
              value={data.snapshot.isConnected ? formatNumberVN(data.snapshot.visits) : 'Chưa có'}
              subText="Yêu cầu GA4 Data API"
            />
            <StatCard
              label="Người dùng duy nhất"
              value={data.snapshot.isConnected ? formatNumberVN(data.snapshot.uniqueUsers) : 'Chưa có'}
              subText="Unique Users"
            />
            <StatCard
              label="Phiên truy cập"
              value={data.snapshot.isConnected ? formatNumberVN(data.snapshot.sessions) : 'Chưa có'}
              subText="Sessions"
            />
            <StatCard
              label="Số trang đã xem"
              value={data.snapshot.isConnected ? formatNumberVN(data.snapshot.pageViews) : 'Chưa có'}
              subText="Page Views"
            />
            <StatCard
              label="Tỷ lệ thoát"
              value={
                data.snapshot.bounceRatePercent !== null
                  ? `${data.snapshot.bounceRatePercent}%`
                  : 'Chưa có'
              }
              subText="Bounce Rate"
            />
            <StatCard
              label="Đơn hàng ghi nhận"
              value={formatNumberVN(data.snapshot.purchaseEvents)}
              subText="Số liệu thực tế từ sổ đơn"
              tone="green"
              icon={<Activity className="h-4 w-4" />}
            />
          </div>

          {/* Phễu chuyển đổi & Cấu hình tích hợp */}
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6 rounded-xl border border-[#E4E4E7] bg-white p-3.5 sm:p-5">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">
                Phễu hành vi & Chuyển đổi khách hàng
              </h2>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Các bước tìm kiếm và giỏ hàng sẽ hiển thị tự động sau khi kết nối GA4 Data API; bước Đặt đơn lấy trực tiếp từ hệ thống đơn hàng.
              </p>

              <div className="mt-4 space-y-2.5 sm:space-y-3">
                {[
                  {
                    step: '1. Tìm kiếm sản phẩm trên website',
                    value: data.snapshot.isConnected ? formatNumberVN(data.snapshot.searchEvents) : 'Chờ đồng bộ GA4',
                  },
                  {
                    step: '2. Thêm sản phẩm vào giỏ hàng',
                    value: data.snapshot.isConnected ? formatNumberVN(data.snapshot.addToCartEvents) : 'Chờ đồng bộ GA4',
                  },
                  {
                    step: '3. Tiến hành đặt hàng / Checkout',
                    value: data.snapshot.isConnected ? formatNumberVN(data.snapshot.beginCheckoutEvents) : 'Chờ đồng bộ GA4',
                  },
                  {
                    step: '4. Đơn hàng thành công (Chưa hủy)',
                    value: `${formatNumberVN(data.snapshot.purchaseEvents)} đơn`,
                    highlight: true,
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className={`flex flex-col min-[420px]:flex-row min-[420px]:items-center justify-between gap-1.5 rounded-lg border px-3 py-2.5 sm:px-4 sm:py-3 text-xs ${
                      item.highlight
                        ? 'border-[#BBF7D0] bg-[#F0FDF4]'
                        : 'border-[#F4F4F5] bg-[#FAFAFA]'
                    }`}
                  >
                    <span className="font-medium text-[#0A0A0A]">{item.step}</span>
                    <span
                      className={`shrink-0 font-semibold tabular-nums ${
                        item.highlight ? 'text-[#15803D]' : 'text-[#52525B]'
                      }`}
                    >
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleSaveConfig}
              className="lg:col-span-6 rounded-xl border border-[#E4E4E7] bg-white p-3.5 sm:p-5 space-y-4"
            >
              <div className="flex items-center gap-2 border-b border-[#F4F4F5] pb-3">
                <Settings2 className="h-4 w-4 text-[#DC2626]" />
                <h2 className="text-sm font-semibold text-[#0A0A0A]">
                  Cấu hình kết nối đo lường (GA4 / GTM / GSC)
                </h2>
              </div>

              <label className="block text-xs font-medium text-[#0A0A0A]">
                Google Analytics 4 Measurement ID (định dạng G-XXXXXXXXXX)
                <input
                  type="text"
                  placeholder="G-XXXXXXXXXX"
                  value={ga4Id}
                  disabled={!can('analytics', 'edit')}
                  onChange={(e) => setGa4Id(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm font-mono disabled:bg-[#F4F4F5]"
                />
              </label>

              <label className="block text-xs font-medium text-[#0A0A0A]">
                Google Tag Manager Container ID (định dạng GTM-XXXXXXX)
                <input
                  type="text"
                  placeholder="GTM-XXXXXXX"
                  value={gtmId}
                  disabled={!can('analytics', 'edit')}
                  onChange={(e) => setGtmId(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm font-mono disabled:bg-[#F4F4F5]"
                />
              </label>

              <label className="flex items-center gap-2.5 text-xs font-medium text-[#0A0A0A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={gscConnected}
                  disabled={!can('analytics', 'edit')}
                  onChange={(e) => setGscConnected(e.target.checked)}
                  className="h-4 w-4 rounded border-[#D4D4D8] accent-[#DC2626]"
                />
                <span>Đã xác minh quyền sở hữu trên Google Search Console</span>
              </label>

              {can('analytics', 'edit') && (
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{saving ? 'Đang lưu...' : 'Lưu cấu hình tích hợp'}</span>
                  </button>
                </div>
              )}
            </form>
          </div>
        </>
      )}
    </div>
  );
};
