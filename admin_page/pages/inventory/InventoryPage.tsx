/**
 * @file frontend/admin_page/pages/inventory/InventoryPage.tsx
 * @description Quản lý kho: Tồn kho, Phiếu nhập/xuất/điều chỉnh/kiểm kê (bắt buộc người thực hiện + lý do),
 * Nhà cung cấp, Giá vốn và Báo cáo hàng bán chậm / tồn lâu.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Building, ClipboardCheck, Plus, X } from 'lucide-react';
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
  AdminProduct,
  InventoryMovementType,
  InventorySlip,
  Supplier,
} from '../../types/admin';
import { formatCurrencyVND, formatDateTimeVN } from '../../utils/formatters';

const SLIP_TYPE_LABELS: Record<InventoryMovementType, { label: string; cls: string }> = {
  stock_in: { label: 'Phiếu nhập', cls: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]' },
  stock_out: { label: 'Phiếu xuất', cls: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]' },
  adjustment: { label: 'Điều chỉnh', cls: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]' },
  stocktake: { label: 'Kiểm kê', cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]' },
};

export const InventoryPage: React.FC<{
  onToast: (type: 'success' | 'error', message: string) => void;
}> = ({ onToast }) => {
  const { can } = useAdminAuth();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [slips, setSlips] = useState<InventorySlip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [tab, setTab] = useState<'stock' | 'slips' | 'suppliers' | 'slow'>('stock');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');

  // Modal tạo phiếu nhập / xuất / điều chỉnh / kiểm kê
  const [slipModalOpen, setSlipModalOpen] = useState(false);
  const [slipForm, setSlipForm] = useState({
    type: 'stock_in' as InventoryMovementType,
    productId: '',
    quantity: 10,
    unitCost: '',
    supplierId: '',
    reason: '',
  });

  // Modal thêm nhà cung cấp
  const [supModalOpen, setSupModalOpen] = useState(false);
  const [supForm, setSupForm] = useState({
    name: '',
    contactName: '',
    phone: '',
    email: '',
    address: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminFetch<{
        products: AdminProduct[];
        suppliers: Supplier[];
        slips: InventorySlip[];
      }>('/inventory');
      setProducts(res.products);
      setSuppliers(res.suppliers);
      setSlips(res.slips);
      if (res.products.length > 0 && !slipForm.productId) {
        setSlipForm((prev) => ({
          ...prev,
          productId: res.products[0].id,
          supplierId: res.suppliers[0]?.id ?? '',
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu kho.');
    } finally {
      setLoading(false);
    }
  }, [slipForm.productId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const metrics = useMemo(() => {
    const lowStock = products.filter((p) => p.stockQuantity > 0 && p.stockQuantity <= p.minStockThreshold);
    const outOfStock = products.filter((p) => p.stockQuantity <= 0);
    const totalUnits = products.reduce((s, p) => s + p.stockQuantity, 0);
    const totalCostKnown = products.reduce(
      (s, p) => s + (p.costPrice !== null ? p.costPrice * p.stockQuantity : 0),
      0
    );
    return {
      lowCount: lowStock.length,
      outCount: outOfStock.length,
      totalUnits,
      totalCostKnown,
    };
  }, [products]);

  const filteredStock = useMemo(() => {
    if (stockFilter === 'low') {
      return products.filter((p) => p.stockQuantity > 0 && p.stockQuantity <= p.minStockThreshold);
    }
    if (stockFilter === 'out') {
      return products.filter((p) => p.stockQuantity <= 0);
    }
    return products;
  }, [products, stockFilter]);

  const slowMovingProducts = useMemo(
    () =>
      [...products]
        .filter((p) => p.stockQuantity > 10 && p.salesCount < 15)
        .sort((a, b) => a.salesCount - b.salesCount || b.stockQuantity - a.stockQuantity),
    [products]
  );

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const stockPagination = usePagination(filteredStock);
  const slipsPagination = usePagination(slips);
  const suppliersPagination = usePagination(suppliers);
  const slowPagination = usePagination(slowMovingProducts);

  useEffect(() => {
    stockPagination.setPage(1);
  }, [stockFilter, stockPagination.setPage]);

  const handleCreateSlip = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await adminFetch<{ slip: InventorySlip; product: AdminProduct }>(
        '/inventory/slips',
        {
          method: 'POST',
          body: {
            type: slipForm.type,
            productId: slipForm.productId,
            quantity: Number(slipForm.quantity),
            unitCost: slipForm.unitCost === '' ? null : Number(slipForm.unitCost),
            supplierId: slipForm.supplierId || undefined,
            reason: slipForm.reason,
          },
        }
      );
      setSlips((prev) => [res.slip, ...prev]);
      setProducts((prev) => prev.map((p) => (p.id === res.product.id ? res.product : p)));
      setSlipModalOpen(false);
      setSlipForm((prev) => ({ ...prev, reason: '' }));
      onToast('success', `Đã lập phiếu ${res.slip.slipCode} (${res.slip.sku}).`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể lập phiếu kho.');
    }
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await adminFetch<{ item: Supplier }>('/inventory/suppliers', {
        method: 'POST',
        body: supForm,
      });
      setSuppliers((prev) => [res.item, ...prev]);
      setSupModalOpen(false);
      setSupForm({ name: '', contactName: '', phone: '', email: '', address: '' });
      onToast('success', `Đã thêm nhà cung cấp "${res.item.name}".`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Không thể thêm nhà cung cấp.');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-[#0A0A0A]">Quản lý kho & Tồn kho</h1>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Mỗi lần nhập, xuất, kiểm kê hay điều chỉnh đều ghi nhận người thực hiện, thời gian và lý do.
          </p>
        </div>
        {can('inventory', 'create') && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSlipForm((prev) => ({ ...prev, type: 'stock_in' }));
                setSlipModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] cursor-pointer"
            >
              <ArrowDownToLine className="h-4 w-4" />
              <span>Lập phiếu nhập / điều chỉnh</span>
            </button>
            <button
              type="button"
              onClick={() => setSupModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4D8] bg-white px-3.5 py-2 text-xs font-medium hover:bg-[#F4F4F5] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm nhà cung cấp</span>
            </button>
          </div>
        )}
      </div>

      <DemoDataNotice message="Phiếu kho khởi tạo và nhà cung cấp ban đầu là dữ liệu mẫu. Các phiếu mới bạn tạo sẽ lưu trực tiếp trên máy chủ." />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Tổng đơn vị tồn kho" value={String(metrics.totalUnits)} />
        <StatCard
          label="Giá trị tồn theo giá vốn"
          value={formatCurrencyVND(metrics.totalCostKnown)}
          subText="Tính trên các SKU đã nhập giá vốn"
        />
        <StatCard
          label="Cảnh báo sắp hết hàng"
          value={String(metrics.lowCount)}
          tone={metrics.lowCount > 0 ? 'amber' : 'default'}
        />
        <StatCard
          label="Hết hàng (Tồn = 0)"
          value={String(metrics.outCount)}
          tone={metrics.outCount > 0 ? 'red' : 'default'}
        />
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto no-scrollbar gap-1.5 sm:gap-2 border-b border-[#E4E4E7] pb-2 text-xs font-medium">
        {[
          { id: 'stock', label: 'Tồn kho hiện tại' },
          { id: 'slips', label: `Lịch sử phiếu nhập/xuất (${slips.length})` },
          { id: 'suppliers', label: `Nhà cung cấp (${suppliers.length})` },
          { id: 'slow', label: `Hàng bán chậm / tồn lâu (${slowMovingProducts.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 sm:px-3.5 sm:py-2 cursor-pointer ${
              tab === t.id
                ? 'bg-[#0A0A0A] text-white'
                : 'bg-white text-[#52525B] border border-[#E4E4E7] hover:text-[#0A0A0A]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}
      {loading ? (
        <LoadingState />
      ) : tab === 'stock' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5 sm:gap-2 text-xs">
            {[
              { id: 'all', label: `Tất cả (${products.length})` },
              { id: 'low', label: `Sắp hết (${metrics.lowCount})` },
              { id: 'out', label: `Hết hàng (${metrics.outCount})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStockFilter(f.id as typeof stockFilter)}
                className={`rounded-lg px-3 py-1.5 font-medium cursor-pointer ${
                  stockFilter === f.id
                    ? 'bg-[#DC2626] text-white'
                    : 'border border-[#E4E4E7] bg-white text-[#52525B]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs">
                <thead className="bg-[#FAFAFA] text-[11px] font-semibold text-[#52525B]">
                  <tr>
                    <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Hình ảnh</th>
                    <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">SKU & Tên thiết bị</th>
                    <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Giá vốn</th>
                    <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">Tồn tối thiểu</th>
                    <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">Tồn hiện tại</th>
                    <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Điều chỉnh nhanh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F4F5]">
                  {stockPagination.pagedItems.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAFAFA]">
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <AdminThumbnail src={p.imageUrl} alt={p.name} size="sm" />
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                        <div className="font-semibold text-[#0A0A0A]">{p.name}</div>
                        <div className="text-[#71717A]">{p.sku} · {p.brand}</div>
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right tabular-nums">
                        {p.costPrice !== null ? formatCurrencyVND(p.costPrice) : 'Chưa có'}
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center tabular-nums">{p.minStockThreshold}</td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">
                        <span
                          className={`rounded px-2 py-0.5 font-semibold tabular-nums ${
                            p.stockQuantity <= 0
                              ? 'bg-[#FEF2F2] text-[#DC2626]'
                              : p.stockQuantity <= p.minStockThreshold
                                ? 'bg-[#FFFBEB] text-[#B45309]'
                                : 'bg-[#F0FDF4] text-[#15803D]'
                          }`}
                        >
                          {p.stockQuantity}
                        </span>
                      </td>
                      <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">
                        {can('inventory', 'create') && (
                          <button
                            type="button"
                            onClick={() => {
                              setSlipForm({
                                type: 'stock_in',
                                productId: p.id,
                                quantity: 10,
                                unitCost: p.costPrice ? String(p.costPrice) : '',
                                supplierId: suppliers[0]?.id ?? '',
                                reason: '',
                              });
                              setSlipModalOpen(true);
                            }}
                            className="rounded-lg border border-[#E4E4E7] px-2.5 py-1 font-medium hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                          >
                            Nhập / Kiểm kê
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={stockPagination.page}
              pageSize={stockPagination.pageSize}
              totalItems={stockPagination.totalItems}
              onPageChange={stockPagination.setPage}
              unitLabel="sản phẩm"
            />
          </div>
        </div>
      ) : tab === 'slips' ? (
        <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs">
              <thead className="bg-[#FAFAFA] text-[11px] font-semibold text-[#52525B]">
                <tr>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Mã phiếu & Loại</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Hình ảnh</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Sản phẩm / SKU</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">Biến động</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Lý do & Nhà cung cấp</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Người thực hiện & Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F4F5]">
                {slipsPagination.pagedItems.map((s) => (
                  <tr key={s.id}>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                      <div className="font-bold text-[#0A0A0A]">{s.slipCode}</div>
                      <span
                        className={`mt-1 inline-block rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                          SLIP_TYPE_LABELS[s.type].cls
                        }`}
                      >
                        {SLIP_TYPE_LABELS[s.type].label}
                      </span>
                    </td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                      <AdminThumbnail
                        src={productMap.get(s.productId)?.imageUrl}
                        alt={s.productName}
                        size="sm"
                      />
                    </td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                      <div className="font-medium text-[#0A0A0A]">{s.productName}</div>
                      <div className="text-[#71717A]">{s.sku}</div>
                    </td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center tabular-nums">
                      <div className="font-bold text-[#0A0A0A]">
                        {s.quantityChange > 0 ? `+${s.quantityChange}` : s.quantityChange}
                      </div>
                      <div className="text-[11px] text-[#71717A]">
                        {s.previousStock} → {s.newStock}
                      </div>
                    </td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                      <div className="text-[#0A0A0A]">{s.reason}</div>
                      {s.supplierName && (
                        <div className="text-[11px] text-[#71717A]">NCC: {s.supplierName}</div>
                      )}
                    </td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                      <div className="font-medium text-[#0A0A0A]">{s.performedBy}</div>
                      <div className="text-[11px] text-[#71717A]">{formatDateTimeVN(s.performedAt)}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={slipsPagination.page}
            pageSize={slipsPagination.pageSize}
            totalItems={slipsPagination.totalItems}
            onPageChange={slipsPagination.setPage}
            unitLabel="phiếu kho"
          />
        </div>
      ) : tab === 'suppliers' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
            {suppliersPagination.pagedItems.map((sup) => (
              <div key={sup.id} className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 sm:p-5 text-xs space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0A0A0A]">
                  <Building className="h-4 w-4 text-[#DC2626]" />
                  <span>{sup.name}</span>
                </div>
                <div>Liên hệ: <strong>{sup.contactName}</strong> · {sup.phone}</div>
                {sup.email && <div className="text-[#52525B]">Email: {sup.email}</div>}
                <div className="text-[#52525B]">Địa chỉ: {sup.address}</div>
              </div>
            ))}
          </div>
          {suppliers.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
              <PaginationBar
                page={suppliersPagination.page}
                pageSize={suppliersPagination.pageSize}
                totalItems={suppliersPagination.totalItems}
                onPageChange={suppliersPagination.setPage}
                unitLabel="nhà cung cấp"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E4E4E7] text-left text-xs">
              <thead className="bg-[#FAFAFA] text-[11px] font-semibold text-[#52525B]">
                <tr>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Hình ảnh</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Sản phẩm tồn lâu / bán chậm</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">Tồn kho</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center">Lượt bán ghi nhận</th>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right">Giá trị tồn (Giá bán)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F4F5]">
                {slowPagination.pagedItems.map((p) => (
                  <tr key={p.id}>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                      <AdminThumbnail src={p.imageUrl} alt={p.name} size="sm" />
                    </td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                      <div className="font-semibold text-[#0A0A0A]">{p.name}</div>
                      <div className="text-[#71717A]">{p.sku} · {p.brand}</div>
                    </td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center font-semibold text-[#B45309] tabular-nums">
                      {p.stockQuantity}
                    </td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-center tabular-nums">{p.salesCount}</td>
                    <td className="px-2.5 py-2.5 sm:px-4 sm:py-3 text-right font-semibold tabular-nums">
                      {formatCurrencyVND(p.stockQuantity * p.price)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={slowPagination.page}
            pageSize={slowPagination.pageSize}
            totalItems={slowPagination.totalItems}
            onPageChange={slowPagination.setPage}
            unitLabel="sản phẩm"
          />
        </div>
      )}

      {/* Modal lập phiếu kho */}
      {slipModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-4"
          onClick={() => setSlipModalOpen(false)}
        >
          <form
            onSubmit={handleCreateSlip}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-6 shadow-2xl space-y-3.5 sm:space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#F4F4F5] pb-3">
              <h2 className="text-sm sm:text-base font-bold">Lập phiếu nhập / xuất / kiểm kê kho</h2>
              <button type="button" onClick={() => setSlipModalOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#71717A]" />
              </button>
            </div>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
              {[
                { id: 'stock_in', label: 'Nhập kho', icon: <ArrowDownToLine className="h-3.5 w-3.5" /> },
                { id: 'stock_out', label: 'Xuất kho', icon: <ArrowUpFromLine className="h-3.5 w-3.5" /> },
                { id: 'adjustment', label: 'Điều chỉnh +/-', icon: <ClipboardCheck className="h-3.5 w-3.5" /> },
                { id: 'stocktake', label: 'Kiểm kê chốt tồn', icon: <ClipboardCheck className="h-3.5 w-3.5" /> },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setSlipForm({ ...slipForm, type: opt.id as InventoryMovementType })
                  }
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-medium cursor-pointer ${
                    slipForm.type === opt.id
                      ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                      : 'border-[#D4D4D8] text-[#52525B]'
                  }`}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            <label className="block">
              <span className="mb-1 block font-medium">Sản phẩm *</span>
              <select
                value={slipForm.productId}
                onChange={(e) => setSlipForm({ ...slipForm, productId: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.sku}] {p.name} (Tồn: {p.stockQuantity})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block font-medium">
                  {slipForm.type === 'stocktake'
                    ? 'Số lượng thực tế *'
                    : slipForm.type === 'adjustment'
                      ? 'Chênh lệch (+/-) *'
                      : 'Số lượng *'}
                </span>
                <input
                  type="number"
                  required
                  value={slipForm.quantity}
                  onChange={(e) => setSlipForm({ ...slipForm, quantity: Number(e.target.value) })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>

              <label className="block">
                <span className="mb-1 block font-medium">Giá vốn nhập (VNĐ)</span>
                <input
                  type="number"
                  min={0}
                  value={slipForm.unitCost}
                  onChange={(e) => setSlipForm({ ...slipForm, unitCost: e.target.value })}
                  placeholder="Tùy chọn"
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
                />
              </label>
            </div>

            {slipForm.type === 'stock_in' && (
              <label className="block">
                <span className="mb-1 block font-medium">Nhà cung cấp</span>
                <select
                  value={slipForm.supplierId}
                  onChange={(e) => setSlipForm({ ...slipForm, supplierId: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#D4D4D8] px-2.5"
                >
                  <option value="">Không chọn</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block">
              <span className="mb-1 block font-medium">
                Lý do nhập / xuất / điều chỉnh (Bắt buộc) *
              </span>
              <input
                required
                minLength={3}
                value={slipForm.reason}
                onChange={(e) => setSlipForm({ ...slipForm, reason: e.target.value })}
                placeholder="VD: Nhập lô Makita tháng 12 hoặc kiểm kê phát hiện lệch..."
                className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSlipModalOpen(false)}
                className="rounded-lg border border-[#D4D4D8] px-4 py-2 font-medium cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#DC2626] px-4 py-2 font-medium text-white hover:bg-[#B91C1C] cursor-pointer"
              >
                Xác nhận phiếu kho
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal thêm nhà cung cấp */}
      {supModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-4"
          onClick={() => setSupModalOpen(false)}
        >
          <form
            onSubmit={handleCreateSupplier}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-6 shadow-2xl space-y-3 text-xs"
          >
            <h2 className="text-sm sm:text-base font-bold">Thêm nhà cung cấp</h2>
            <input
              required
              placeholder="Tên công ty / Nhà cung cấp *"
              value={supForm.name}
              onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
            />
            <input
              placeholder="Người liên hệ"
              value={supForm.contactName}
              onChange={(e) => setSupForm({ ...supForm, contactName: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
            />
            <input
              required
              placeholder="Số điện thoại *"
              value={supForm.phone}
              onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
            />
            <input
              placeholder="Địa chỉ kho / văn phòng"
              value={supForm.address}
              onChange={(e) => setSupForm({ ...supForm, address: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#D4D4D8] px-3"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSupModalOpen(false)}
                className="rounded-lg border border-[#D4D4D8] px-4 py-2 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#DC2626] px-4 py-2 text-white cursor-pointer"
              >
                Lưu NCC
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
