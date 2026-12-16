/**
 * @file frontend/admin_page/pages/finance/FinanceAccountingPage.tsx
 * @description Quản lý Tài chính & Kế toán: tách bạch doanh thu, đối soát thanh toán, chi phí vận hành và lợi nhuận ước tính.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Download,
  Plus,
  RefreshCw,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  ConfirmDialog,
  DemoDataNotice,
  ErrorBanner,
  LoadingState,
  StatCard,
} from '../../components/common/AdminUi';
import { PaginationBar } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import {
  AdminOrder,
  AdminPaymentMethod,
  FinanceExpenseEntry,
} from '../../types/admin';
import { downloadCsvFile } from '../../utils/csv';
import {
  formatCurrencyVND,
  formatDateVN,
  formatNumberVN,
  PAYMENT_METHOD_LABELS,
} from '../../utils/formatters';

interface FinanceSummary {
  range: string;
  hasDemoData: boolean;
  hasCompleteCostData: boolean;
  missingCostItemCount: number;
  ordersCount: number;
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
}

interface PaymentBreakdownRow {
  method: AdminPaymentMethod;
  count: number;
  paidAmount: number;
  pendingAmount: number;
  refundedAmount: number;
}

interface FinanceResponse {
  summary: FinanceSummary;
  paymentBreakdown: PaymentBreakdownRow[];
  expenses: FinanceExpenseEntry[];
}

const TIME_FILTERS = [
  { id: 'today', label: 'Hôm nay' },
  { id: 'yesterday', label: 'Hôm qua' },
  { id: '7d', label: '7 ngày' },
  { id: '30d', label: '30 ngày' },
  { id: 'this_month', label: 'Tháng này' },
  { id: 'last_month', label: 'Tháng trước' },
  { id: 'quarter', label: 'Quý này' },
  { id: 'year', label: 'Năm nay' },
  { id: 'custom', label: 'Tùy chọn' },
];

const EXPENSE_CATEGORY_LABELS: Record<FinanceExpenseEntry['category'], string> = {
  ads: 'Quảng cáo & Marketing',
  operating: 'Chi phí vận hành',
  shipping_support: 'Hỗ trợ vận chuyển',
  other: 'Chi phí khác',
};

export const FinanceAccountingPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
  embedded?: boolean;
}> = ({ onToast, embedded = false }) => {
  const { can } = useAdminAuth();
  const [range, setRange] = useState('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [data, setData] = useState<FinanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [expenseModal, setExpenseModal] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: 'operating' as FinanceExpenseEntry['category'],
    title: '',
    amount: 0,
    note: '',
  });
  const [deleteTarget, setDeleteTarget] = useState<FinanceExpenseEntry | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const expensesPagination = usePagination(data?.expenses ?? []);

  useEffect(() => {
    expensesPagination.setPage(1);
  }, [range, customFrom, customTo, expensesPagination.setPage]);

  const loadFinance = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ range });
      if (range === 'custom' && customFrom) qs.set('from', customFrom);
      if (range === 'custom' && customTo) qs.set('to', customTo);
      const res = await adminFetch<FinanceResponse>(`/finance?${qs.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu tài chính.');
    } finally {
      setLoading(false);
    }
  }, [range, customFrom, customTo]);

  useEffect(() => {
    if (range !== 'custom' || (customFrom && customTo)) {
      loadFinance();
    }
  }, [loadFinance, range, customFrom, customTo]);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseForm.title.trim() || expenseForm.amount < 0) {
      onToast('error', 'Vui lòng nhập tên khoản chi và số tiền hợp lệ.');
      return;
    }
    setSubmitting(true);
    try {
      await adminFetch<{ item: FinanceExpenseEntry }>('/finance/expenses', {
        method: 'POST',
        body: {
          date: new Date(expenseForm.date).toISOString(),
          category: expenseForm.category,
          title: expenseForm.title.trim(),
          amount: Number(expenseForm.amount),
          note: expenseForm.note.trim(),
        },
      });
      setExpenseModal(false);
      setExpenseForm({
        date: new Date().toISOString().slice(0, 10),
        category: 'operating',
        title: '',
        amount: 0,
        note: '',
      });
      onToast('success', 'Đã ghi nhận khoản chi phí mới.');
      await loadFinance();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể ghi nhận chi phí.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteExpense = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await adminFetch(`/finance/expenses/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      onToast('success', 'Đã xóa khoản chi phí.');
      await loadFinance();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể xóa khoản chi phí.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    const { summary } = data;
    const headers = [
      'Nhóm chỉ tiêu',
      'Chỉ tiêu tài chính',
      'Giá trị (VND)',
      'Ghi chú',
    ];
    const rows: unknown[][] = [
      ['Doanh thu', 'Doanh thu đặt hàng', summary.orderedRevenue, `${summary.ordersCount} đơn`],
      ['Doanh thu', 'Doanh thu đã thanh toán', summary.paidRevenue, ''],
      ['Doanh thu', 'Chưa thanh toán / Chờ đối soát', summary.unpaidRevenue, ''],
      ['Doanh thu', 'Giảm giá / Khuyến mãi', summary.discountTotal, ''],
      ['Doanh thu', 'Hoàn tiền', summary.refundTotal, ''],
      ['Doanh thu', 'Doanh thu thuần', summary.netRevenue, ''],
      ['Vận chuyển', 'Phí ship thu từ khách', summary.shippingCollected, ''],
      ['Vận chuyển', 'Phí ship cửa hàng chịu', summary.shippingBorneByStore, ''],
      [
        'Giá vốn',
        'Tổng giá vốn hàng bán (COGS)',
        summary.cogsTotal ?? summary.partialCogsRecorded,
        summary.hasCompleteCostData ? 'Đủ dữ liệu giá vốn' : `Thiếu giá vốn ở ${summary.missingCostItemCount} dòng hàng`,
      ],
      ['Chi phí', 'Chi phí quảng cáo', summary.adsExpense, ''],
      ['Chi phí', 'Chi phí vận hành', summary.operatingExpense, ''],
      ['Chi phí', 'Chi phí khác & hỗ trợ ship', summary.otherExpense, ''],
      [
        'Lợi nhuận',
        'Lợi nhuận gộp',
        summary.grossProfit ?? 'Chưa đủ dữ liệu giá vốn',
        '',
      ],
      [
        'Lợi nhuận',
        'Lợi nhuận ròng ước tính',
        summary.estimatedNetProfit ?? 'Chưa đủ dữ liệu giá vốn',
        summary.profitMarginPercent !== null ? `Biên LN: ${summary.profitMarginPercent}%` : '',
      ],
    ];
    downloadCsvFile(`gpa-tai-chinh-${range}-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    onToast('success', 'Đã xuất báo cáo tài chính CSV.');
  };

  const totalExpense = data
    ? data.summary.adsExpense + data.summary.operatingExpense + data.summary.otherExpense
    : 0;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Tiêu đề & hành động */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {embedded ? (
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#0F172A]">Tài chính, Đối soát & Chi phí</h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Theo dõi doanh thu đã thu, công nợ COD/chuyển khoản, giá vốn và sổ chi phí vận hành.
            </p>
          </div>
        ) : (
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0A0A0A]">Tài chính & Kế toán</h1>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Theo dõi doanh thu đặt hàng, đã thanh toán, đối soát COD/chuyển khoản, giá vốn, chi phí và lợi nhuận ước tính.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {can('finance', 'export') && (
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!data}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-[#F4F4F5] disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Xuất CSV</span>
            </button>
          )}
          {can('finance', 'create') && (
            <button
              type="button"
              onClick={() => setExpenseModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Ghi nhận chi phí</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadFinance}
            aria-label="Làm mới dữ liệu tài chính"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#52525B] hover:text-[#0A0A0A] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Bộ lọc thời gian */}
      <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5">
        {TIME_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setRange(f.id)}
            className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 sm:px-3 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer ${
              range === f.id
                ? 'bg-[#0A0A0A] text-white'
                : 'border border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {range === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E4E4E7] bg-white p-3.5 text-xs">
          <Calendar className="h-4 w-4 text-[#DC2626]" />
          <label className="flex items-center gap-2 font-medium">
            Từ ngày:
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="rounded-lg border border-[#D4D4D8] px-2.5 py-1.5"
            />
          </label>
          <label className="flex items-center gap-2 font-medium">
            Đến ngày:
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="rounded-lg border border-[#D4D4D8] px-2.5 py-1.5"
            />
          </label>
        </div>
      )}

      {data?.summary.hasDemoData && (
        <DemoDataNotice message="Một phần đơn hàng và khoản chi phí trong kỳ là dữ liệu minh họa [Dữ liệu demo]. Khi phát sinh giao dịch thực tế, số liệu sẽ tự động cộng dồn chính xác." />
      )}

      {data && !data.summary.hasCompleteCostData && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
          <div>
            <span className="font-semibold">Chưa đủ dữ liệu giá vốn để kết luận lợi nhuận: </span>
            <span>
              Có {data.summary.missingCostItemCount} dòng sản phẩm trong đơn hàng kỳ này chưa có giá vốn (costPrice).
              Hệ thống chỉ ghi nhận phần giá vốn đã biết ({formatCurrencyVND(data.summary.partialCogsRecorded)}) và không tự suy đoán lợi nhuận.
            </span>
          </div>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={loadFinance} />}
      {loading && !data && <LoadingState />}

      {data && (
        <>
          {/* Hàng KPI tài chính */}
          <div className="grid grid-cols-1 gap-2.5 sm:gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Doanh thu đặt hàng"
              value={formatCurrencyVND(data.summary.orderedRevenue)}
              subText={`${formatNumberVN(data.summary.ordersCount)} đơn (trừ đơn đã hủy)`}
              icon={<Wallet className="h-4 w-4" />}
            />
            <StatCard
              label="Đã thanh toán"
              value={formatCurrencyVND(data.summary.paidRevenue)}
              subText={`Chờ thu / Đối soát: ${formatCurrencyVND(data.summary.unpaidRevenue)}`}
              tone="green"
            />
            <StatCard
              label="Doanh thu thuần"
              value={formatCurrencyVND(data.summary.netRevenue)}
              subText={`Hoàn tiền: ${formatCurrencyVND(data.summary.refundTotal)} · Giảm giá: ${formatCurrencyVND(data.summary.discountTotal)}`}
              tone="blue"
            />
            <StatCard
              label="Lợi nhuận ròng ước tính"
              value={
                data.summary.estimatedNetProfit !== null
                  ? formatCurrencyVND(data.summary.estimatedNetProfit)
                  : 'Chưa đủ giá vốn'
              }
              subText={
                data.summary.grossProfit !== null
                  ? `LN gộp: ${formatCurrencyVND(data.summary.grossProfit)} · Biên: ${data.summary.profitMarginPercent ?? 0}%`
                  : 'Vui lòng bổ sung giá nhập cho sản phẩm'
              }
              tone={data.summary.estimatedNetProfit !== null ? 'green' : 'amber'}
            />
          </div>

          {/* Chi tiết cơ cấu giá vốn, ship và chi phí */}
          <div className="grid grid-cols-1 gap-2.5 sm:gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Giá vốn hàng bán (COGS)"
              value={
                data.summary.cogsTotal !== null
                  ? formatCurrencyVND(data.summary.cogsTotal)
                  : `${formatCurrencyVND(data.summary.partialCogsRecorded)}*`
              }
              subText={
                data.summary.hasCompleteCostData
                  ? 'Đủ 100% giá vốn đơn hàng'
                  : '*Chưa bao gồm dòng hàng thiếu giá vốn'
              }
            />
            <StatCard
              label="Vận chuyển (Thu / Cửa hàng chịu)"
              value={formatCurrencyVND(data.summary.shippingBorneByStore)}
              subText={`Phí ship thu từ khách: ${formatCurrencyVND(data.summary.shippingCollected)}`}
            />
            <StatCard
              label="Chi phí quảng cáo & vận hành"
              value={formatCurrencyVND(totalExpense)}
              subText={`Ads: ${formatCurrencyVND(data.summary.adsExpense)} · VH: ${formatCurrencyVND(data.summary.operatingExpense)}`}
              tone="amber"
            />
            <StatCard
              label="Chưa thanh toán / Chờ đối soát"
              value={formatCurrencyVND(data.summary.unpaidRevenue)}
              subText="COD hoặc chuyển khoản chờ xác nhận"
              tone={data.summary.unpaidRevenue > 0 ? 'red' : 'default'}
            />
          </div>

          {/* Bảng đối soát theo phương thức thanh toán */}
          <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
            <div className="border-b border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-3 sm:px-5 sm:py-3.5">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">
                Đối soát theo phương thức thanh toán (Kỳ lọc)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs sm:text-sm">
                <thead className="bg-white text-[11px] sm:text-xs font-semibold uppercase text-[#52525B]">
                  <tr>
                    <th className="px-3 py-2.5 sm:px-5 sm:py-3">Phương thức</th>
                    <th className="px-3 py-2.5 sm:px-5 sm:py-3 text-right">Số đơn</th>
                    <th className="px-3 py-2.5 sm:px-5 sm:py-3 text-right">Đã thu (Đã thanh toán)</th>
                    <th className="px-3 py-2.5 sm:px-5 sm:py-3 text-right">Chờ đối soát / Chưa thu</th>
                    <th className="px-3 py-2.5 sm:px-5 sm:py-3 text-right">Đã hoàn tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F4F5]">
                  {data.paymentBreakdown.map((row) => (
                    <tr key={row.method} className="hover:bg-[#FAFAFA]">
                      <td className="px-3 py-2.5 sm:px-5 sm:py-3 font-medium text-[#0A0A0A]">
                        {PAYMENT_METHOD_LABELS[row.method]}
                      </td>
                      <td className="px-3 py-2.5 sm:px-5 sm:py-3 text-right tabular-nums text-[#52525B]">
                        {formatNumberVN(row.count)}
                      </td>
                      <td className="px-3 py-2.5 sm:px-5 sm:py-3 text-right font-semibold text-[#15803D] tabular-nums">
                        {formatCurrencyVND(row.paidAmount)}
                      </td>
                      <td className="px-3 py-2.5 sm:px-5 sm:py-3 text-right font-medium text-[#B45309] tabular-nums">
                        {formatCurrencyVND(row.pendingAmount)}
                      </td>
                      <td className="px-3 py-2.5 sm:px-5 sm:py-3 text-right text-[#DC2626] tabular-nums">
                        {formatCurrencyVND(row.refundedAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sổ chi phí */}
          <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-3 sm:px-5 sm:py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-[#0A0A0A]">
                  Sổ chi phí cửa hàng ({data.expenses.length} khoản chi)
                </h2>
                <p className="text-xs text-[#71717A]">
                  Ghi nhận chi phí quảng cáo, mặt bằng, nhân sự và hỗ trợ cước vận chuyển.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs sm:text-sm">
                <thead className="bg-white text-[11px] sm:text-xs font-semibold uppercase text-[#52525B]">
                  <tr>
                    <th className="px-3 py-2.5 sm:px-5 sm:py-3">Ngày chi</th>
                    <th className="px-3 py-2.5 sm:px-5 sm:py-3">Khoản chi</th>
                    <th className="px-3 py-2.5 sm:px-5 sm:py-3">Nhóm chi phí</th>
                    <th className="px-3 py-2.5 sm:px-5 sm:py-3">Người ghi nhận</th>
                    <th className="px-3 py-2.5 sm:px-5 sm:py-3 text-right">Số tiền</th>
                    <th className="px-3 py-2.5 sm:px-5 sm:py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F4F5]">
                  {data.expenses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#71717A]">
                        Chưa có khoản chi phí nào được ghi nhận.
                      </td>
                    </tr>
                  ) : (
                    expensesPagination.pagedItems.map((exp) => (
                      <tr key={exp.id} className="hover:bg-[#FAFAFA]">
                        <td className="px-3 py-2.5 sm:px-5 sm:py-3 text-xs text-[#52525B] tabular-nums whitespace-nowrap">
                          {formatDateVN(exp.date)}
                        </td>
                        <td className="px-3 py-2.5 sm:px-5 sm:py-3">
                          <div className="flex items-center gap-2 font-medium text-[#0A0A0A]">
                            <span>{exp.title}</span>
                            {exp.isDemoData && (
                              <span className="rounded bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-semibold text-[#B45309]">
                                Demo
                              </span>
                            )}
                          </div>
                          {exp.note && <div className="text-xs text-[#71717A]">{exp.note}</div>}
                        </td>
                        <td className="px-3 py-2.5 sm:px-5 sm:py-3 text-xs text-[#52525B]">
                          {EXPENSE_CATEGORY_LABELS[exp.category]}
                        </td>
                        <td className="px-3 py-2.5 sm:px-5 sm:py-3 text-xs text-[#52525B]">{exp.createdBy}</td>
                        <td className="px-3 py-2.5 sm:px-5 sm:py-3 text-right font-semibold text-[#DC2626] tabular-nums whitespace-nowrap">
                          {formatCurrencyVND(exp.amount)}
                        </td>
                        <td className="px-3 py-2.5 sm:px-5 sm:py-3 text-right">
                          {can('finance', 'delete') && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(exp)}
                              aria-label={`Xóa khoản chi ${exp.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] text-[#52525B] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={expensesPagination.page}
              pageSize={expensesPagination.pageSize}
              totalItems={expensesPagination.totalItems}
              onPageChange={expensesPagination.setPage}
              unitLabel="khoản chi"
            />
          </div>
        </>
      )}

      {/* Modal thêm chi phí */}
      {expenseModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2.5 sm:p-4"
          onClick={() => setExpenseModal(false)}
        >
          <form
            onSubmit={handleCreateExpense}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl border border-[#E4E4E7] bg-white p-4 sm:p-6 shadow-xl space-y-3.5 sm:space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#F4F4F5] pb-3">
              <h3 className="text-sm sm:text-base font-semibold text-[#0A0A0A]">Ghi nhận khoản chi phí</h3>
              <button
                type="button"
                onClick={() => setExpenseModal(false)}
                className="rounded p-1 text-[#71717A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-[#0A0A0A]">
                Ngày chi
                <input
                  type="date"
                  required
                  value={expenseForm.date}
                  onChange={(e) => setExpenseForm((f) => ({ ...f, date: e.target.value }))}
                  className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-medium text-[#0A0A0A]">
                Nhóm chi phí
                <select
                  value={expenseForm.category}
                  onChange={(e) =>
                    setExpenseForm((f) => ({
                      ...f,
                      category: e.target.value as FinanceExpenseEntry['category'],
                    }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm"
                >
                  <option value="ads">Quảng cáo & Marketing</option>
                  <option value="operating">Chi phí vận hành</option>
                  <option value="shipping_support">Hỗ trợ vận chuyển</option>
                  <option value="other">Chi phí khác</option>
                </select>
              </label>
            </div>

            <label className="block text-xs font-medium text-[#0A0A0A]">
              Tên khoản chi *
              <input
                type="text"
                required
                placeholder="VD: Chạy quảng cáo Google Shopping tháng này"
                value={expenseForm.title}
                onChange={(e) => setExpenseForm((f) => ({ ...f, title: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm"
              />
            </label>

            <label className="block text-xs font-medium text-[#0A0A0A]">
              Số tiền (VNĐ) *
              <input
                type="number"
                min={0}
                required
                value={expenseForm.amount}
                onChange={(e) => setExpenseForm((f) => ({ ...f, amount: Number(e.target.value) }))}
                className="mt-1 h-9 w-full rounded-lg border border-[#D4D4D8] px-3 text-sm tabular-nums"
              />
            </label>

            <label className="block text-xs font-medium text-[#0A0A0A]">
              Ghi chú chứng từ
              <textarea
                rows={2}
                value={expenseForm.note}
                onChange={(e) => setExpenseForm((f) => ({ ...f, note: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#D4D4D8] p-2.5 text-sm"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExpenseModal(false)}
                className="rounded-lg border border-[#D4D4D8] px-4 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-[#F4F4F5] cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Đang lưu...' : 'Lưu khoản chi'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa khoản chi phí"
        description={`Bạn chắc chắn muốn xóa khoản chi "${deleteTarget?.title}"? Thao tác này sẽ cập nhật lại lợi nhuận ước tính của kỳ báo cáo.`}
        confirmLabel="Xóa khoản chi"
        loading={submitting}
        onConfirm={handleDeleteExpense}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
