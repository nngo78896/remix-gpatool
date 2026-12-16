/**
 * @file frontend/admin_page/pages/orders/OrdersPage.tsx
 * @description Quản lý đơn hàng: 10 trạng thái, bộ lọc, chi tiết đơn, lịch sử thay đổi,
 * xử lý đổi trả/hoàn tiền theo quyền approve, in hóa đơn / phiếu giao hàng và xuất CSV.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  Eye,
  Printer,
  RotateCcw,
  Search,
  Truck,
  X,
} from 'lucide-react';
import {
  ConfirmDialog,
  DemoDataNotice,
  ErrorBanner,
  LoadingState,
} from '../../components/common/AdminUi';
import { DataTable, DataTableColumn } from '../../components/tables/DataTable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { usePagination } from '../../hooks/usePagination';
import { adminFetch } from '../../services/apiClient';
import { AdminOrder, AdminPaymentStatus, OrderStatus } from '../../types/admin';
import { downloadCsvFile } from '../../utils/csv';
import {
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
  formatCurrencyVND,
  formatDateTimeVN,
  normalizeTextVN,
} from '../../utils/formatters';

const ALL_ORDER_STATUSES: OrderStatus[] = [
  'new',
  'pending_confirm',
  'confirmed',
  'preparing',
  'shipping',
  'delivered',
  'completed',
  'cancelled',
  'return_requested',
  'refunded',
];

export const OrdersPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
}> = ({ onToast }) => {
  const { can } = useAdminAuth();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [paymentFilter, setPaymentFilter] = useState<AdminPaymentStatus | 'all'>('all');

  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>('confirmed');
  const [nextPayStatus, setNextPayStatus] = useState<AdminPaymentStatus>('unpaid');
  const [nextDeliveryStatus, setNextDeliveryStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [internalNoteDraft, setInternalNoteDraft] = useState('');
  const [confirmRefundOpen, setConfirmRefundOpen] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminFetch<{ items: AdminOrder[] }>('/orders');
      setOrders(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách đơn hàng.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const filtered = useMemo(() => {
    const q = normalizeTextVN(query);
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.orderStatus !== statusFilter) return false;
      if (paymentFilter !== 'all' && o.paymentStatus !== paymentFilter) return false;
      if (q) {
        const hay = normalizeTextVN(
          `${o.orderCode} ${o.customerName} ${o.customerPhone} ${o.shippingAddress}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, query, statusFilter, paymentFilter]);

  const { page, setPage, pageSize, pagedItems: paged } = usePagination(filtered);

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, paymentFilter, setPage]);

  const openOrderDetail = (order: AdminOrder) => {
    setSelectedOrder(order);
    setNextStatus(order.orderStatus);
    setNextPayStatus(order.paymentStatus);
    setNextDeliveryStatus(order.deliveryStatus);
    setStatusNote('');
    setInternalNoteDraft(order.internalNote);
  };

  const submitStatusUpdate = async () => {
    if (!selectedOrder) return;
    if (
      (nextStatus === 'refunded' || nextPayStatus === 'refunded') &&
      !confirmRefundOpen
    ) {
      setConfirmRefundOpen(true);
      return;
    }

    try {
      const res = await adminFetch<{ item: AdminOrder }>(`/orders/${selectedOrder.id}/status`, {
        method: 'PATCH',
        body: {
          orderStatus: nextStatus,
          paymentStatus: nextPayStatus,
          deliveryStatus: nextDeliveryStatus,
          note: statusNote,
        },
      });
      setOrders((prev) => prev.map((o) => (o.id === res.item.id ? res.item : o)));
      setSelectedOrder(res.item);
      setStatusNote('');
      setConfirmRefundOpen(false);
      onToast('success', `Đã cập nhật trạng thái đơn #${res.item.orderCode}.`);
    } catch (err) {
      setConfirmRefundOpen(false);
      onToast('error', err instanceof Error ? err.message : 'Không thể cập nhật đơn hàng.');
    }
  };

  const saveInternalNote = async () => {
    if (!selectedOrder) return;
    try {
      const res = await adminFetch<{ item: AdminOrder }>(`/orders/${selectedOrder.id}/note`, {
        method: 'PATCH',
        body: { internalNote: internalNoteDraft },
      });
      setOrders((prev) => prev.map((o) => (o.id === res.item.id ? res.item : o)));
      setSelectedOrder(res.item);
      onToast('success', 'Đã lưu ghi chú nội bộ.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lưu ghi chú.');
    }
  };

  const handlePrintSlip = (mode: 'invoice' | 'shipping') => {
    if (!selectedOrder) return;
    document.body.dataset.gpaPrintMode = mode;
    window.print();
  };

  const handleExportCsv = () => {
    downloadCsvFile(
      `gpa-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Mã đơn',
        'Ngày tạo',
        'Khách hàng',
        'SĐT',
        'Địa chỉ',
        'Tạm tính',
        'Giảm giá',
        'Phí ship',
        'Tổng tiền',
        'PTTT',
        'Trạng thái TT',
        'Trạng thái đơn',
      ],
      filtered.map((o) => [
        o.orderCode,
        formatDateTimeVN(o.createdAt),
        o.customerName,
        o.customerPhone,
        o.shippingAddress,
        o.subtotal,
        o.discountAmount,
        o.shippingFee,
        o.total,
        PAYMENT_METHOD_LABELS[o.paymentMethod],
        PAYMENT_STATUS_META[o.paymentStatus].label,
        ORDER_STATUS_META[o.orderStatus].label,
      ])
    );
    onToast('success', `Đã xuất ${filtered.length} đơn hàng ra CSV.`);
  };

  const columns: DataTableColumn<AdminOrder>[] = [
    {
      key: 'code',
      header: 'Mã đơn & Thời gian',
      render: (o) => (
        <div className="text-xs">
          <div className="font-bold text-[#0A0A0A]">
            #{o.orderCode}
            {o.isDemoData && (
              <span className="ml-1.5 rounded bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-medium text-[#B45309]">
                Demo
              </span>
            )}
          </div>
          <div className="text-[#71717A]">{formatDateTimeVN(o.createdAt)}</div>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Khách hàng',
      render: (o) => (
        <div className="max-w-[240px] text-xs">
          <div className="truncate font-semibold text-[#0A0A0A]">{o.customerName}</div>
          <div className="text-[#52525B]">{o.customerPhone}</div>
        </div>
      ),
    },
    {
      key: 'total',
      header: 'Tổng tiền',
      align: 'right',
      render: (o) => (
        <div className="text-xs tabular-nums">
          <div className="font-bold text-[#DC2626]">{formatCurrencyVND(o.total)}</div>
          <div className="text-[#71717A]">{o.items.length} dòng SP</div>
        </div>
      ),
    },
    {
      key: 'payment',
      header: 'Thanh toán',
      render: (o) => (
        <div className="space-y-1 text-xs">
          <div className="text-[#52525B]">{PAYMENT_METHOD_LABELS[o.paymentMethod]}</div>
          <span
            className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-medium ${
              PAYMENT_STATUS_META[o.paymentStatus].badgeClass
            }`}
          >
            {PAYMENT_STATUS_META[o.paymentStatus].label}
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái đơn',
      render: (o) => (
        <span
          className={`inline-block rounded-md border px-2.5 py-1 text-xs font-medium ${
            ORDER_STATUS_META[o.orderStatus].badgeClass
          }`}
        >
          {ORDER_STATUS_META[o.orderStatus].label}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Chi tiết',
      align: 'right',
      render: (o) => (
        <button
          type="button"
          onClick={() => openOrderDetail(o)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E4E4E7] px-3 py-1.5 text-xs font-medium hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Xử lý</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-[#0A0A0A]">Quản lý đơn hàng</h1>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Theo dõi 10 trạng thái vận hành, thanh toán, đổi trả, hoàn tiền và in chứng từ.
          </p>
        </div>
        {can('orders', 'export') && (
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2 text-xs font-medium hover:bg-[#F4F4F5] cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Xuất đơn hàng CSV</span>
          </button>
        )}
      </div>

      <DemoDataNotice message="Các đơn hàng hiển thị nhãn Demo là dữ liệu mẫu phục vụ kiểm thử quy trình vận hành và kế toán." />

      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#E4E4E7] bg-white p-3 sm:p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm mã đơn, tên khách, SĐT..."
            className="h-9 w-full rounded-lg border border-[#D4D4D8] pr-3 pl-9 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as OrderStatus | 'all')}
          className="h-9 rounded-lg border border-[#D4D4D8] px-2.5 text-xs"
        >
          <option value="all">Tất cả 10 trạng thái đơn</option>
          {ALL_ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {ORDER_STATUS_META[st].label}
            </option>
          ))}
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value as AdminPaymentStatus | 'all')}
          className="h-9 rounded-lg border border-[#D4D4D8] px-2.5 text-xs"
        >
          <option value="all">Tất cả trạng thái thanh toán</option>
          {(Object.keys(PAYMENT_STATUS_META) as AdminPaymentStatus[]).map((ps) => (
            <option key={ps} value={ps}>
              {PAYMENT_STATUS_META[ps].label}
            </option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadOrders} />}
      {loading && orders.length === 0 ? (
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

      {/* Drawer chi tiết & xử lý đơn hàng */}
      {selectedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex justify-end bg-black/50"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
          >
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E4E4E7] px-3.5 py-3 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-[#0A0A0A]">
                  Chi tiết đơn hàng #{selectedOrder.orderCode}
                </h2>
                <p className="text-xs text-[#71717A]">
                  Ngày tạo: {formatDateTimeVN(selectedOrder.createdAt)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => handlePrintSlip('invoice')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4D4D8] px-2 py-1 sm:px-2.5 sm:py-1.5 text-[11px] sm:text-xs font-medium hover:bg-[#F4F4F5] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>In hóa đơn</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintSlip('shipping')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4D4D8] px-2 py-1 sm:px-2.5 sm:py-1.5 text-[11px] sm:text-xs font-medium hover:bg-[#F4F4F5] cursor-pointer"
                >
                  <Truck className="h-3.5 w-3.5" />
                  <span>Phiếu giao</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="rounded-lg p-1.5 text-[#71717A] hover:bg-[#F4F4F5] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4 sm:space-y-5 text-xs">
              {/* Thông tin khách hàng & giao nhận */}
              <div className="grid grid-cols-1 gap-3 sm:gap-4 rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3 sm:p-4 sm:grid-cols-2">
                <div>
                  <div className="font-semibold text-[#0A0A0A]">Khách hàng</div>
                  <div className="mt-1 font-medium">{selectedOrder.customerName}</div>
                  <div className="text-[#52525B]">{selectedOrder.customerPhone}</div>
                  {selectedOrder.customerEmail && (
                    <div className="text-[#52525B]">{selectedOrder.customerEmail}</div>
                  )}
                </div>
                <div>
                  <div className="font-semibold text-[#0A0A0A]">Địa chỉ giao hàng</div>
                  <p className="mt-1 text-[#52525B]">{selectedOrder.shippingAddress}</p>
                  <p className="mt-1 text-[#71717A]">
                    Giao vận: <strong className="text-[#0A0A0A]">{selectedOrder.deliveryStatus}</strong>
                  </p>
                </div>
              </div>

              {/* Danh sách sản phẩm */}
              <div className="overflow-hidden rounded-xl border border-[#E4E4E7]">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-[#E4E4E7]">
                    <thead className="bg-[#FAFAFA] font-semibold text-[#52525B]">
                      <tr>
                        <th className="px-2.5 py-2 sm:px-3 sm:py-2 text-left">Sản phẩm / SKU</th>
                        <th className="px-2.5 py-2 sm:px-3 sm:py-2 text-center">SL</th>
                        <th className="px-2.5 py-2 sm:px-3 sm:py-2 text-right">Đơn giá</th>
                        <th className="px-2.5 py-2 sm:px-3 sm:py-2 text-right">Thành tiền</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F4F4F5]">
                      {selectedOrder.items.map((item) => (
                        <tr key={item.sku}>
                          <td className="px-2.5 py-2 sm:px-3 sm:py-2.5">
                            <div className="font-semibold text-[#0A0A0A]">{item.productName}</div>
                            <div className="text-[11px] text-[#71717A]">
                              {item.sku} · {item.variantLabel} · BH {item.warrantyMonths}T
                            </div>
                          </td>
                          <td className="px-2.5 py-2 sm:px-3 sm:py-2.5 text-center tabular-nums">{item.quantity}</td>
                          <td className="px-2.5 py-2 sm:px-3 sm:py-2.5 text-right tabular-nums">
                            {formatCurrencyVND(item.unitPrice)}
                          </td>
                          <td className="px-2.5 py-2 sm:px-3 sm:py-2.5 text-right font-semibold tabular-nums">
                            {formatCurrencyVND(item.unitPrice * item.quantity)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="space-y-1 border-t border-[#E4E4E7] bg-[#FAFAFA] p-3.5 text-right tabular-nums">
                  <div>Tạm tính: {formatCurrencyVND(selectedOrder.subtotal)}</div>
                  <div>
                    Mã giảm giá {selectedOrder.couponCode ? `(${selectedOrder.couponCode})` : ''}: -
                    {formatCurrencyVND(selectedOrder.discountAmount)}
                  </div>
                  <div>Phí vận chuyển thu khách: {formatCurrencyVND(selectedOrder.shippingFee)}</div>
                  <div className="text-sm font-bold text-[#DC2626]">
                    Tổng thanh toán: {formatCurrencyVND(selectedOrder.total)}
                  </div>
                </div>
              </div>

              {/* Cập nhật trạng thái */}
              {can('orders', 'edit') && (
                <div className="rounded-xl border border-[#E4E4E7] p-4 space-y-3">
                  <div className="font-semibold text-[#0A0A0A]">Cập nhật trạng thái xử lý</div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-[#52525B]">Trạng thái đơn hàng</span>
                      <select
                        value={nextStatus}
                        onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5"
                      >
                        {ALL_ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {ORDER_STATUS_META[st].label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[#52525B]">Trạng thái thanh toán</span>
                      <select
                        value={nextPayStatus}
                        onChange={(e) => setNextPayStatus(e.target.value as AdminPaymentStatus)}
                        className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5"
                      >
                        {(Object.keys(PAYMENT_STATUS_META) as AdminPaymentStatus[]).map((ps) => (
                          <option key={ps} value={ps}>
                            {PAYMENT_STATUS_META[ps].label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <input
                    value={nextDeliveryStatus}
                    onChange={(e) => setNextDeliveryStatus(e.target.value)}
                    placeholder="Trạng thái vận chuyển chi tiết (VD: Đang giao bởi GHTK)..."
                    className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                  />
                  <input
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="Ghi chú lý do thay đổi trạng thái (lưu vào lịch sử đơn)..."
                    className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                  />
                  <div className="flex flex-wrap justify-between gap-2">
                    {can('orders', 'approve') && selectedOrder.orderStatus !== 'refunded' && (
                      <button
                        type="button"
                        onClick={() => {
                          setNextStatus('refunded');
                          setNextPayStatus('refunded');
                          setConfirmRefundOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 font-medium text-[#DC2626] cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Xử lý đổi trả / Hoàn tiền</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={submitStatusUpdate}
                      className="ml-auto rounded-lg bg-[#DC2626] px-4 py-2 font-medium text-white hover:bg-[#B91C1C] cursor-pointer"
                    >
                      Cập nhật trạng thái
                    </button>
                  </div>
                </div>
              )}

              {/* Ghi chú nội bộ */}
              {can('orders', 'edit') && (
                <div className="rounded-xl border border-[#E4E4E7] p-4 space-y-2">
                  <div className="font-semibold text-[#0A0A0A]">Ghi chú nội bộ nhân viên</div>
                  <textarea
                    rows={2}
                    value={internalNoteDraft}
                    onChange={(e) => setInternalNoteDraft(e.target.value)}
                    className="w-full rounded-lg border border-[#D4D4D8] p-2.5"
                  />
                  <button
                    type="button"
                    onClick={saveInternalNote}
                    className="rounded-lg border border-[#0A0A0A] px-3 py-1.5 font-medium text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white cursor-pointer"
                  >
                    Lưu ghi chú
                  </button>
                </div>
              )}

              {/* Lịch sử thay đổi */}
              <div className="rounded-xl border border-[#E4E4E7] p-4">
                <div className="font-semibold text-[#0A0A0A]">Lịch sử thay đổi đơn hàng</div>
                <div className="mt-3 space-y-2.5">
                  {selectedOrder.history.map((ev) => (
                    <div key={ev.id} className="border-l-2 border-[#DC2626] pl-3">
                      <div className="font-semibold text-[#0A0A0A]">
                        {ORDER_STATUS_META[ev.toStatus].label}
                        <span className="ml-2 font-normal text-[#71717A]">
                          bởi {ev.actorName} · {formatDateTimeVN(ev.at)}
                        </span>
                      </div>
                      <div className="text-[#52525B]">{ev.note}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmRefundOpen}
        title="Xác nhận hoàn tiền đơn hàng"
        description={`Bạn sắp chuyển đơn hàng #${selectedOrder?.orderCode} sang trạng thái "Đã hoàn tiền" (${formatCurrencyVND(selectedOrder?.total)}). Thao tác này yêu cầu quyền Phê duyệt và ảnh hưởng trực tiếp tới doanh thu thuần.`}
        confirmLabel="Xác nhận hoàn tiền"
        onConfirm={submitStatusUpdate}
        onCancel={() => setConfirmRefundOpen(false)}
      />
    </div>
  );
};
