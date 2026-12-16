/**
 * @file frontend/admin_page/pages/reports/ReportsCenterPage.tsx
 * @description Trung tâm Báo cáo tổng hợp dành riêng cho Kế toán và Chủ cửa hàng (hỗ trợ xuất CSV & In báo cáo).
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileBarChart2,
  Printer,
  RefreshCw,
} from 'lucide-react';
import {
  DemoDataNotice,
  ErrorBanner,
  LoadingState,
  StatCard,
} from '../../components/common/AdminUi';
import { AdminThumbnail } from '../../components/common/AdminImageField';
import { PaginationBar } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import {
  AdminCustomer,
  AdminOrder,
  AdminProduct,
  AdminRoleId,
  FinanceExpenseEntry,
} from '../../types/admin';
import { downloadCsvFile } from '../../utils/csv';
import {
  formatCurrencyVND,
  formatDateTimeVN,
  formatNumberVN,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
} from '../../utils/formatters';
import { ROLE_LABELS } from '../../utils/permissions';

interface ReportsResponse {
  financeSummary: {
    range: string;
    hasDemoData: boolean;
    hasCompleteCostData: boolean;
    missingCostItemCount: number;
    ordersCount: number;
    completedOrdersCount: number;
    cancelledOrdersCount: number;
    orderedRevenue: number;
    paidRevenue: number;
    unpaidRevenue: number;
    refundTotal: number;
    netRevenue: number;
    discountTotal: number;
    shippingCollected: number;
    cogsTotal: number | null;
    partialCogsRecorded: number;
    shippingBorneByStore: number;
    adsExpense: number;
    operatingExpense: number;
    otherExpense: number;
    grossProfit: number | null;
    estimatedNetProfit: number | null;
    profitMarginPercent: number | null;
    ordersInRange: AdminOrder[];
    expensesInRange: FinanceExpenseEntry[];
  };
  employeeStats: {
    id: string;
    name: string;
    roleId: AdminRoleId;
    ordersHandled: number;
    revenueHandled: number;
  }[];
  inventoryValuation: {
    totalUnits: number;
    retailValue: number;
    costValue: number;
    missingCostSkus: number;
  };
  topCustomers: AdminCustomer[];
  topSellingProducts: AdminProduct[];
}

const PERIOD_OPTIONS = [
  { id: 'today', label: 'Hôm nay' },
  { id: '7d', label: '7 ngày' },
  { id: '30d', label: '30 ngày' },
  { id: 'this_month', label: 'Tháng này' },
  { id: 'last_month', label: 'Tháng trước' },
  { id: 'quarter', label: 'Quý này' },
  { id: 'year', label: 'Năm nay' },
];

export const ReportsCenterPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
}> = ({ onToast }) => {
  const { user, can } = useAdminAuth();
  const [range, setRange] = useState('30d');
  const [activeTab, setActiveTab] = useState<'accountant' | 'owner'>(() =>
    user?.roleId === 'accountant' ? 'accountant' : 'owner'
  );
  const [data, setData] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const ordersPagination = usePagination(data?.financeSummary.ordersInRange ?? []);
  const empPagination = usePagination(data?.employeeStats ?? []);
  const topCustomersPagination = usePagination(data?.topCustomers ?? []);
  const topProductsPagination = usePagination(data?.topSellingProducts ?? []);

  useEffect(() => {
    ordersPagination.setPage(1);
    empPagination.setPage(1);
    topCustomersPagination.setPage(1);
    topProductsPagination.setPage(1);
  }, [
    range,
    activeTab,
    ordersPagination.setPage,
    empPagination.setPage,
    topCustomersPagination.setPage,
    topProductsPagination.setPage,
  ]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminFetch<ReportsResponse>(`/reports?range=${range}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu báo cáo.');
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleExportActiveCsv = () => {
    if (!data) return;
    if (activeTab === 'accountant') {
      const headers = [
        'Mã đơn',
        'Thời gian tạo',
        'Khách hàng',
        'Phương thức thanh toán',
        'Trạng thái thanh toán',
        'Trạng thái đơn',
        'Tạm tính',
        'Giảm giá',
        'Phí ship thu',
        'Tổng đơn',
        'Hoàn tiền',
        'Dữ liệu demo',
      ];
      const rows = data.financeSummary.ordersInRange.map((o) => [
        o.orderCode,
        formatDateTimeVN(o.createdAt),
        o.customerName,
        PAYMENT_METHOD_LABELS[o.paymentMethod],
        PAYMENT_STATUS_META[o.paymentStatus].label,
        ORDER_STATUS_META[o.orderStatus].label,
        o.subtotal,
        o.discountAmount,
        o.shippingFee,
        o.total,
        o.refundAmount ?? 0,
        o.isDemoData ? 'Demo' : 'Thực tế',
      ]);
      downloadCsvFile(`gpa-bao-cao-ke-toan-${range}.csv`, headers, rows);
      onToast('success', 'Đã xuất báo cáo kế toán chi tiết đơn hàng.');
    } else {
      const headers = [
        'SKU',
        'Tên sản phẩm',
        'Thương hiệu',
        'Giá bán',
        'Giá vốn',
        'Tồn kho',
        'Lượt bán',
        'Doanh thu catalog ước tính',
      ];
      const rows = data.topSellingProducts.map((p) => [
        p.sku,
        p.name,
        p.brand,
        p.price,
        p.costPrice ?? 'Chưa có',
        p.stockQuantity,
        p.salesCount,
        p.price * p.salesCount,
      ]);
      downloadCsvFile(`gpa-bao-cao-chu-cua-hang-${range}.csv`, headers, rows);
      onToast('success', 'Đã xuất báo cáo điều hành chủ cửa hàng.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Tiêu đề & hành động */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-[#0A0A0A]">Trung tâm Báo cáo tổng hợp</h1>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Tách riêng bộ báo cáo đối soát sổ sách cho Kế toán và báo cáo hiệu quả kinh doanh cho Chủ cửa hàng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {can('reports', 'export') && (
            <button
              type="button"
              onClick={handleExportActiveCsv}
              disabled={!data}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-[#F4F4F5] disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Xuất CSV ({activeTab === 'accountant' ? 'Kế toán' : 'Chủ cửa hàng'})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A0A0A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#27272A] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>In báo cáo</span>
          </button>
          <button
            type="button"
            onClick={loadReports}
            aria-label="Làm mới báo cáo"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#52525B] hover:text-[#0A0A0A] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Tabs đối tượng báo cáo + kỳ báo cáo */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 border-b border-[#E4E4E7] pb-3 print:hidden">
        <div className="flex w-full sm:w-auto items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('accountant')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 sm:px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              activeTab === 'accountant'
                ? 'bg-[#DC2626] text-white'
                : 'border border-[#E4E4E7] bg-white text-[#52525B] hover:text-[#0A0A0A]'
            }`}
          >
            <FileBarChart2 className="h-4 w-4" />
            <span>Báo cáo Kế toán</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('owner')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 sm:px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              activeTab === 'owner'
                ? 'bg-[#DC2626] text-white'
                : 'border border-[#E4E4E7] bg-white text-[#52525B] hover:text-[#0A0A0A]'
            }`}
          >
            <FileBarChart2 className="h-4 w-4" />
            <span>Báo cáo Chủ cửa hàng</span>
          </button>
        </div>

        <div className="flex w-full sm:w-auto items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap">
          {PERIOD_OPTIONS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setRange(p.id)}
              className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                range === p.id
                  ? 'bg-[#0A0A0A] text-white'
                  : 'border border-[#E4E4E7] bg-white text-[#52525B] hover:text-[#0A0A0A]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {data?.financeSummary.hasDemoData && (
        <DemoDataNotice message="Báo cáo hiện bao gồm đơn hàng và chi phí khởi tạo mẫu [Dữ liệu demo] kết hợp cùng danh mục sản phẩm thật của GPA Tools." />
      )}

      {error && <ErrorBanner message={error} onRetry={loadReports} />}
      {loading && !data && <LoadingState />}

      {data && activeTab === 'accountant' && (
        <div className="space-y-6">
          {!data.financeSummary.hasCompleteCostData && (
            <div className="flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#78350F]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
              <span>
                Lưu ý kế toán: Có {data.financeSummary.missingCostItemCount} dòng hàng trong đơn thiếu giá vốn nên cột Lợi nhuận chưa thể kết sổ đầy đủ.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard
              label="Doanh thu đặt hàng"
              value={formatCurrencyVND(data.financeSummary.orderedRevenue)}
              subText={`${data.financeSummary.ordersCount} đơn (Hủy: ${data.financeSummary.cancelledOrdersCount})`}
            />
            <StatCard
              label="Đã thu tiền"
              value={formatCurrencyVND(data.financeSummary.paidRevenue)}
              tone="green"
            />
            <StatCard
              label="Chưa thu / Chờ đối soát"
              value={formatCurrencyVND(data.financeSummary.unpaidRevenue)}
              tone="amber"
            />
            <StatCard
              label="Hoàn tiền & Giảm giá"
              value={formatCurrencyVND(
                data.financeSummary.refundTotal + data.financeSummary.discountTotal
              )}
              subText={`Hoàn: ${formatCurrencyVND(data.financeSummary.refundTotal)}`}
              tone="red"
            />
            <StatCard
              label="Doanh thu thuần"
              value={formatCurrencyVND(data.financeSummary.netRevenue)}
              subText={
                data.financeSummary.estimatedNetProfit !== null
                  ? `LN ròng ước tính: ${formatCurrencyVND(data.financeSummary.estimatedNetProfit)}`
                  : 'Lợi nhuận: Chưa đủ giá vốn'
              }
              tone="blue"
            />
          </div>

          {/* Sổ chi tiết đơn hàng đối soát */}
          <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
            <div className="border-b border-[#E4E4E7] bg-[#FAFAFA] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">
                Bảng kê chứng từ đơn hàng kỳ báo cáo ({data.financeSummary.ordersInRange.length} đơn)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs">
                <thead className="bg-white font-semibold uppercase text-[#52525B]">
                  <tr>
                    <th className="px-4 py-3">Mã đơn</th>
                    <th className="px-4 py-3">Ngày đặt</th>
                    <th className="px-4 py-3">Khách hàng</th>
                    <th className="px-4 py-3">Thanh toán</th>
                    <th className="px-4 py-3">Trạng thái đơn</th>
                    <th className="px-4 py-3 text-right">Giảm giá</th>
                    <th className="px-4 py-3 text-right">Tổng thanh toán</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F4F5]">
                  {ordersPagination.pagedItems.map((ord) => (
                    <tr key={ord.id} className="hover:bg-[#FAFAFA]">
                      <td className="px-4 py-3 font-semibold text-[#0A0A0A]">
                        {ord.orderCode}
                        {ord.isDemoData && (
                          <span className="ml-1.5 rounded bg-[#FFFBEB] px-1 py-0.5 text-[10px] text-[#B45309]">
                            Demo
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[#52525B] tabular-nums">
                        {formatDateTimeVN(ord.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-[#0A0A0A]">{ord.customerName}</td>
                      <td className="px-4 py-3">
                        <div className="text-[#0A0A0A]">
                          {PAYMENT_METHOD_LABELS[ord.paymentMethod]}
                        </div>
                        <span
                          className={`mt-0.5 inline-block rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                            PAYMENT_STATUS_META[ord.paymentStatus].badgeClass
                          }`}
                        >
                          {PAYMENT_STATUS_META[ord.paymentStatus].label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[11px] font-medium ${
                            ORDER_STATUS_META[ord.orderStatus].badgeClass
                          }`}
                        >
                          {ORDER_STATUS_META[ord.orderStatus].label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-[#52525B] tabular-nums">
                        {formatCurrencyVND(ord.discountAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#0A0A0A] tabular-nums">
                        {formatCurrencyVND(ord.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={ordersPagination.page}
              pageSize={ordersPagination.pageSize}
              totalItems={ordersPagination.totalItems}
              onPageChange={ordersPagination.setPage}
              unitLabel="đơn hàng"
            />
          </div>
        </div>
      )}

      {data && activeTab === 'owner' && (
        <div className="space-y-6">
          {/* Định giá tồn kho & chỉ số điều hành */}
          <div className="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Tổng đơn vị hàng tồn kho"
              value={formatNumberVN(data.inventoryValuation.totalUnits)}
              subText="Tính trên toàn bộ SKU hiện tại"
            />
            <StatCard
              label="Giá trị kho (Theo giá bán)"
              value={formatCurrencyVND(data.inventoryValuation.retailValue)}
              tone="blue"
            />
            <StatCard
              label="Giá trị kho (Theo giá vốn)"
              value={formatCurrencyVND(data.inventoryValuation.costValue)}
              subText={
                data.inventoryValuation.missingCostSkus > 0
                  ? `${data.inventoryValuation.missingCostSkus} SKU chưa có giá nhập`
                  : 'Đủ giá vốn toàn kho'
              }
              tone="amber"
            />
            <StatCard
              label="Doanh thu thuần kỳ lọc"
              value={formatCurrencyVND(data.financeSummary.netRevenue)}
              subText={`Đơn hoàn thành: ${data.financeSummary.completedOrdersCount}`}
              tone="green"
            />
          </div>

          {/* Hiệu suất nhân viên + Top khách hàng */}
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
            <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
              <div>
                <div className="border-b border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-3 sm:px-5 sm:py-3.5">
                  <h2 className="text-sm font-semibold text-[#0A0A0A]">
                    Hiệu suất xử lý đơn theo nhân viên
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs">
                    <thead className="bg-white font-semibold uppercase text-[#52525B]">
                      <tr>
                        <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Nhân viên</th>
                        <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Vai trò</th>
                        <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Đơn phụ trách</th>
                        <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Doanh số xử lý</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F4F4F5]">
                      {empPagination.pagedItems.map((emp) => (
                        <tr key={emp.id} className="hover:bg-[#FAFAFA]">
                          <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 font-medium text-[#0A0A0A]">{emp.name}</td>
                          <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-[#52525B] whitespace-nowrap">{ROLE_LABELS[emp.roleId]}</td>
                          <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right tabular-nums">{emp.ordersHandled}</td>
                          <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right font-semibold text-[#DC2626] tabular-nums whitespace-nowrap">
                            {formatCurrencyVND(emp.revenueHandled)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <PaginationBar
                compact
                page={empPagination.page}
                pageSize={empPagination.pageSize}
                totalItems={empPagination.totalItems}
                onPageChange={empPagination.setPage}
                unitLabel="nhân viên"
              />
            </div>

            <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
              <div>
                <div className="border-b border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-3 sm:px-5 sm:py-3.5">
                  <h2 className="text-sm font-semibold text-[#0A0A0A]">
                    Top khách hàng đóng góp doanh số
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs">
                    <thead className="bg-white font-semibold uppercase text-[#52525B]">
                      <tr>
                        <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Khách hàng</th>
                        <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Nhóm</th>
                        <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Số đơn</th>
                        <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Tổng chi tiêu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F4F4F5]">
                      {topCustomersPagination.pagedItems.map((cust) => (
                        <tr key={cust.id} className="hover:bg-[#FAFAFA]">
                          <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 font-medium text-[#0A0A0A]">
                            {cust.name}
                            {cust.isDemoData && (
                              <span className="ml-1.5 rounded bg-[#FFFBEB] px-1 py-0.5 text-[10px] text-[#B45309]">
                                Demo
                              </span>
                            )}
                          </td>
                          <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-[#52525B] whitespace-nowrap">
                            {cust.group === 'enterprise'
                              ? 'Doanh nghiệp'
                              : cust.group === 'loyal'
                                ? 'Thân thiết'
                                : 'Khách lẻ'}
                          </td>
                          <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right tabular-nums">{cust.totalOrders}</td>
                          <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right font-semibold text-[#15803D] tabular-nums whitespace-nowrap">
                            {formatCurrencyVND(cust.totalSpent)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <PaginationBar
                compact
                page={topCustomersPagination.page}
                pageSize={topCustomersPagination.pageSize}
                totalItems={topCustomersPagination.totalItems}
                onPageChange={topCustomersPagination.setPage}
                unitLabel="khách hàng"
              />
            </div>
          </div>

          {/* Top 10 sản phẩm bán chạy */}
          <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
            <div className="border-b border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-3 sm:px-5 sm:py-3.5">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">
                Top 10 sản phẩm bán chạy (Dữ liệu catalog)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs">
                <thead className="bg-white font-semibold uppercase text-[#52525B]">
                  <tr>
                    <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Hình ảnh</th>
                    <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">SKU</th>
                    <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Tên sản phẩm</th>
                    <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Thương hiệu</th>
                    <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Giá bán</th>
                    <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Tồn kho</th>
                    <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Lượt bán</th>
                    <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Doanh số ước tính</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F4F5]">
                  {topProductsPagination.pagedItems.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAFAFA]">
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <AdminThumbnail src={p.imageUrl} alt={p.name} size="xs" />
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 font-mono text-[#52525B]">{p.sku}</td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 font-medium text-[#0A0A0A]">{p.name}</td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-[#52525B]">{p.brand}</td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right tabular-nums whitespace-nowrap">{formatCurrencyVND(p.price)}</td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right tabular-nums">{p.stockQuantity}</td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right font-semibold tabular-nums">{p.salesCount}</td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right font-semibold text-[#DC2626] tabular-nums whitespace-nowrap">
                        {formatCurrencyVND(p.price * p.salesCount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={topProductsPagination.page}
              pageSize={topProductsPagination.pageSize}
              totalItems={topProductsPagination.totalItems}
              onPageChange={topProductsPagination.setPage}
              unitLabel="sản phẩm"
            />
          </div>
        </div>
      )}
    </div>
  );
};
