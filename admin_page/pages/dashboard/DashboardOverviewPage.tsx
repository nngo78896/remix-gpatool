/**
 * @file admin_page/pages/dashboard/DashboardOverviewPage.tsx
 * @description Tổng quan vận hành tinh gọn: Đơn hàng mới, Doanh thu, Sản phẩm sắp hết hàng, Sản phẩm cần cập nhật, Nội dung chờ xuất bản & Cảnh báo quan trọng.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  Calendar,
  CheckCircle2,
  FileClock,
  FileWarning,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import { DualBarChart } from '../../components/charts/AdminCharts';
import { AdminThumbnail } from '../../components/common/AdminImageField';
import {
  AdminPageHeader,
  DemoDataNotice,
  ErrorBanner,
  LoadingState,
  StatCard,
} from '../../components/common/AdminUi';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { adminFetch } from '../../services/apiClient';
import { formatCurrencyVND, formatNumberVN } from '../../utils/formatters';
import { FinanceAccountingPage } from '../finance/FinanceAccountingPage';

interface DashboardResponse {
  summary: {
    range: string;
    hasDemoData: boolean;
    hasCompleteCostData: boolean;
    missingCostItemCount: number;
    ordersCount: number;
    pendingOrdersCount: number;
    completedOrdersCount: number;
    cancelledOrdersCount: number;
    orderedRevenue: number;
    paidRevenue: number;
    unpaidRevenue: number;
    refundTotal: number;
    netRevenue: number;
    discountTotal: number;
    shippingCollected: number;
    estimatedNetProfit: number | null;
    profitMarginPercent: number | null;
  };
  todayRevenue: number;
  activeProductsCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalCustomers: number;
  newCustomersInRange: number;
  avgOrderValue: number;
  chartSeries: {
    label: string;
    dateKey: string;
    orderedRevenue: number;
    paidRevenue: number;
    orderCount: number;
  }[];
  lowStockAlerts: {
    id: string;
    sku: string;
    name: string;
    imageUrl?: string;
    stockQuantity: number;
    minStockThreshold: number;
  }[];
  productsNeedingUpdateCount?: number;
  productsNeedingUpdate?: {
    id: string;
    sku: string;
    name: string;
    imageUrl?: string;
    reasons: string[];
  }[];
  pendingContentCount?: number;
  pendingContent?: {
    id: string;
    type: 'article' | 'product' | 'banner';
    title: string;
    statusLabel: string;
    updatedAt: string;
  }[];
}

const TIME_FILTERS = [
  { id: 'today', label: 'Hôm nay' },
  { id: '7d', label: '7 ngày' },
  { id: '30d', label: '30 ngày' },
  { id: 'this_month', label: 'Tháng này' },
  { id: 'custom', label: 'Tùy chọn' },
];

type DashboardTab = 'overview' | 'finance';

export const DashboardOverviewPage: React.FC<{
  onNavigate: (path: string, intent?: { tab?: string; itemId?: string }) => void;
  onToast?: (type: 'success' | 'error', message: string) => void;
  initialTab?: DashboardTab;
}> = ({ onNavigate, onToast, initialTab = 'overview' }) => {
  const { canView } = useAdminAuth();
  const canViewOverview = canView('dashboard');
  const canViewFinance = canView('finance');

  const [activeTab, setActiveTab] = useState<DashboardTab>(
    initialTab === 'finance' && canViewFinance
      ? 'finance'
      : canViewOverview
      ? 'overview'
      : 'finance'
  );
  const [range, setRange] = useState('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialTab === 'finance' && canViewFinance) {
      setActiveTab('finance');
    } else if (initialTab === 'overview' && canViewOverview) {
      setActiveTab('overview');
    }
  }, [initialTab, canViewFinance, canViewOverview]);

  const loadDashboard = useCallback(async () => {
    if (!canViewOverview) return;
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ range });
      if (range === 'custom' && customFrom) qs.set('from', customFrom);
      if (range === 'custom' && customTo) qs.set('to', customTo);
      const res = await adminFetch<DashboardResponse>(`/dashboard?${qs.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu tổng quan.');
    } finally {
      setLoading(false);
    }
  }, [range, customFrom, customTo, canViewOverview]);

  useEffect(() => {
    if (activeTab !== 'overview') return;
    if (range !== 'custom' || (customFrom && customTo)) {
      void loadDashboard();
    }
  }, [activeTab, loadDashboard, range, customFrom, customTo]);

  return (
    <div className="space-y-4 sm:space-y-5">
      <AdminPageHeader
        title="Tổng quan vận hành"
        subtitle="Theo dõi đơn hàng mới, doanh thu, sản phẩm cần cập nhật, nội dung chờ xuất bản và cảnh báo tồn kho."
        actions={
          activeTab === 'overview' ? (
            <div className="flex w-full sm:w-auto flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white p-1">
              {TIME_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRange(f.id)}
                  className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    range === f.id
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
              <button
                type="button"
                onClick={loadDashboard}
                aria-label="Làm mới số liệu"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : undefined
        }
      />

      {canViewOverview && canViewFinance && (
        <div className="flex w-full sm:inline-flex sm:w-auto items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-[#0F172A] text-white'
                : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
            }`}
          >
            Tổng quan vận hành
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('finance')}
            className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'finance'
                ? 'bg-[#0F172A] text-white'
                : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
            }`}
          >
            Tài chính & Đối soát
          </button>
        </div>
      )}

      {activeTab === 'finance' && canViewFinance ? (
        <FinanceAccountingPage embedded onToast={onToast ?? (() => {})} />
      ) : (
        <>
          {range === 'custom' && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-xs">
              <Calendar className="h-4 w-4 text-[#DC2626]" />
              <label className="flex items-center gap-2 font-medium text-[#0F172A]">
                Từ ngày:
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5"
                />
              </label>
              <label className="flex items-center gap-2 font-medium text-[#0F172A]">
                Đến ngày:
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5"
                />
              </label>
            </div>
          )}

          {data?.summary.hasDemoData && (
            <DemoDataNotice message="Các đơn hàng và chi phí khởi tạo ban đầu là dữ liệu minh họa (demo). Danh mục sản phẩm được đồng bộ trực tiếp với trang bán hàng GPA Tools." />
          )}

          {error && <ErrorBanner message={error} onRetry={loadDashboard} />}
          {loading && !data && <LoadingState />}

          {data && (
            <>
              {/* 5 Chỉ số vận hành cốt lõi */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <StatCard
                  label="Đơn hàng mới / chờ xử lý"
                  value={formatNumberVN(data.summary.pendingOrdersCount)}
                  subText={`Tổng kỳ: ${formatNumberVN(data.summary.ordersCount)} đơn`}
                  tone={data.summary.pendingOrdersCount > 0 ? 'amber' : 'default'}
                  icon={<ShoppingBag className="h-4 w-4" />}
                />
                <StatCard
                  label="Doanh thu (Kỳ lọc)"
                  value={formatCurrencyVND(data.summary.orderedRevenue)}
                  subText={`Hôm nay: ${formatCurrencyVND(data.todayRevenue)}`}
                  tone="green"
                  icon={<Wallet className="h-4 w-4" />}
                />
                <StatCard
                  label="Sắp hết / Hết hàng"
                  value={`${data.lowStockCount} / ${data.outOfStockCount}`}
                  subText="Sản phẩm cần nhập bổ sung"
                  tone={data.outOfStockCount > 0 ? 'red' : 'default'}
                  icon={<Boxes className="h-4 w-4" />}
                />
                <StatCard
                  label="Sản phẩm cần cập nhật"
                  value={formatNumberVN(data.productsNeedingUpdateCount ?? 0)}
                  subText="Thiếu ảnh, giá vốn hoặc mô tả"
                  tone={(data.productsNeedingUpdateCount ?? 0) > 0 ? 'amber' : 'default'}
                  icon={<FileWarning className="h-4 w-4" />}
                />
                <StatCard
                  label="Nội dung chờ xuất bản"
                  value={formatNumberVN(data.pendingContentCount ?? 0)}
                  subText="Nháp, hẹn đăng hoặc đang ẩn"
                  tone="blue"
                  icon={<FileClock className="h-4 w-4" />}
                />
              </div>

              {/* Thao tác nhanh */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/products')}
                  className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-left text-xs hover:border-[#DC2626] cursor-pointer"
                >
                  <span className="font-semibold text-[#0F172A]">Thêm / sửa sản phẩm</span>
                  <Plus className="h-4 w-4 text-[#DC2626]" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/orders')}
                  className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-left text-xs hover:border-[#0F172A] cursor-pointer"
                >
                  <span className="font-semibold text-[#0F172A]">Xử lý đơn hàng</span>
                  <ArrowUpRight className="h-4 w-4 text-[#64748B]" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/content', { tab: 'articles' })}
                  className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-left text-xs hover:border-[#0F172A] cursor-pointer"
                >
                  <span className="font-semibold text-[#0F172A]">Giao diện & Bài viết</span>
                  <ArrowUpRight className="h-4 w-4 text-[#64748B]" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/inventory')}
                  className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-left text-xs hover:border-[#0F172A] cursor-pointer"
                >
                  <span className="font-semibold text-[#0F172A]">Nhập kho & Nhà cung cấp</span>
                  <ArrowUpRight className="h-4 w-4 text-[#64748B]" />
                </button>
              </div>

              {/* Biểu đồ doanh thu đơn giản 7 ngày + Cảnh báo quan trọng */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <DualBarChart
                    title="Doanh thu đặt hàng & Đã thanh toán (7 ngày gần nhất)"
                    subtitle="Theo dõi dòng tiền và tiến độ đơn thực tế"
                    primaryLabel="Đặt hàng"
                    secondaryLabel="Đã thanh toán"
                    data={data.chartSeries.map((c) => ({
                      label: c.label,
                      primary: c.orderedRevenue,
                      secondary: c.paidRevenue,
                      countLabel: `${c.orderCount} đơn`,
                    }))}
                  />
                </div>

                <div className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2.5">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                      <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
                      <span>Cảnh báo quan trọng</span>
                    </h3>
                    <span className="text-xs text-[#64748B] tabular-nums">
                      AOV: {formatCurrencyVND(data.avgOrderValue)}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    {data.outOfStockCount > 0 && (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[#B91C1C]">
                        <span>
                          <strong>{data.outOfStockCount} sản phẩm</strong> đã hết hàng trên website
                        </span>
                        <button
                          type="button"
                          onClick={() => onNavigate('/admin/inventory')}
                          className="shrink-0 font-semibold underline cursor-pointer"
                        >
                          Nhập kho
                        </button>
                      </div>
                    )}
                    {data.summary.pendingOrdersCount > 0 && (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[#92400E]">
                        <span>
                          <strong>{data.summary.pendingOrdersCount} đơn hàng</strong> đang chờ xác nhận / giao
                        </span>
                        <button
                          type="button"
                          onClick={() => onNavigate('/admin/orders')}
                          className="shrink-0 font-semibold underline cursor-pointer"
                        >
                          Xử lý
                        </button>
                      </div>
                    )}
                    {!data.summary.hasCompleteCostData && (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[#475569]">
                        <span>
                          Thiếu giá vốn ở <strong>{data.summary.missingCostItemCount}</strong> dòng đơn hàng
                        </span>
                        <button
                          type="button"
                          onClick={() => onNavigate('/admin/products')}
                          className="shrink-0 font-semibold text-[#DC2626] underline cursor-pointer"
                        >
                          Bổ sung
                        </button>
                      </div>
                    )}
                    {data.outOfStockCount === 0 &&
                      data.summary.pendingOrdersCount === 0 &&
                      data.summary.hasCompleteCostData && (
                        <div className="flex items-center gap-2 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2.5 text-[#15803D]">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>Hệ thống đang vận hành ổn định, chưa có cảnh báo khẩn cấp.</span>
                        </div>
                      )}
                  </div>
                </div>
              </div>

              {/* 3 Hàng đợi tác nghiệp hằng ngày */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {/* 1. Sản phẩm sắp hết hàng */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2.5">
                      <h3 className="text-sm font-semibold text-[#0F172A]">Sản phẩm sắp hết hàng</h3>
                      <button
                        type="button"
                        onClick={() => onNavigate('/admin/inventory')}
                        className="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
                      >
                        Kho hàng →
                      </button>
                    </div>
                    <div className="mt-2 divide-y divide-[#F1F5F9]">
                      {data.lowStockAlerts.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[#64748B]">
                          Không có sản phẩm dưới mức tồn tối thiểu.
                        </p>
                      ) : (
                        data.lowStockAlerts.slice(0, 6).map((item) => (
                          <div key={item.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                            <div className="flex min-w-0 items-center gap-2">
                              <AdminThumbnail src={item.imageUrl} alt={item.name} size="xs" />
                              <div className="min-w-0">
                                <div className="truncate font-medium text-[#0F172A]">{item.name}</div>
                                <div className="font-mono text-[11px] text-[#64748B]">{item.sku}</div>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 font-semibold tabular-nums ${
                                item.stockQuantity === 0 ? 'text-[#DC2626]' : 'text-[#B45309]'
                              }`}
                            >
                              Tồn: {item.stockQuantity}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. Sản phẩm cần cập nhật */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2.5">
                      <h3 className="text-sm font-semibold text-[#0F172A]">
                        Sản phẩm cần cập nhật ({data.productsNeedingUpdateCount ?? 0})
                      </h3>
                      <button
                        type="button"
                        onClick={() => onNavigate('/admin/products')}
                        className="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
                      >
                        Sản phẩm →
                      </button>
                    </div>
                    <div className="mt-2 divide-y divide-[#F1F5F9]">
                      {!data.productsNeedingUpdate || data.productsNeedingUpdate.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[#64748B]">
                          Tất cả sản phẩm đã đủ thông tin cơ bản.
                        </p>
                      ) : (
                        data.productsNeedingUpdate.slice(0, 6).map((item) => (
                          <div key={item.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                            <div className="flex min-w-0 items-center gap-2">
                              <AdminThumbnail src={item.imageUrl} alt={item.name} size="xs" />
                              <div className="min-w-0">
                                <div className="truncate font-medium text-[#0F172A]">{item.name}</div>
                                <div className="truncate text-[11px] text-[#B45309]">
                                  {item.reasons.slice(0, 2).join(' · ')}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onNavigate('/admin/products', { itemId: item.id })}
                              className="shrink-0 rounded border border-[#E2E8F0] px-2 py-1 text-[11px] font-semibold text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                            >
                              Sửa
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. Nội dung đang chờ xuất bản */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2.5">
                      <h3 className="text-sm font-semibold text-[#0F172A]">
                        Nội dung chờ xuất bản ({data.pendingContentCount ?? 0})
                      </h3>
                      <button
                        type="button"
                        onClick={() => onNavigate('/admin/content', { tab: 'articles' })}
                        className="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
                      >
                        Nội dung →
                      </button>
                    </div>
                    <div className="mt-2 divide-y divide-[#F1F5F9]">
                      {!data.pendingContent || data.pendingContent.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[#64748B]">
                          Không có bài viết nháp hoặc nội dung đang chờ đăng.
                        </p>
                      ) : (
                        data.pendingContent.slice(0, 6).map((item) => (
                          <div key={`${item.type}-${item.id}`} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                            <div className="min-w-0">
                              <div className="truncate font-medium text-[#0F172A]">{item.title}</div>
                              <div className="text-[11px] text-[#64748B]">{item.statusLabel}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (item.type === 'product') {
                                  onNavigate('/admin/products', { itemId: item.id });
                                } else if (item.type === 'banner') {
                                  onNavigate('/admin/content', { tab: 'banners', itemId: item.id });
                                } else {
                                  onNavigate('/admin/content', { tab: 'articles', itemId: item.id });
                                }
                              }}
                              className="shrink-0 rounded border border-[#E2E8F0] px-2 py-1 text-[11px] font-semibold text-[#0F172A] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                            >
                              Mở
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};
